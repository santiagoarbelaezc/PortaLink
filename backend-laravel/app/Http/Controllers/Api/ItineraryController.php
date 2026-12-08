<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ItineraryNotification;
use App\Models\ItineraryTask;
use App\Models\User;
use App\Notifications\ItineraryTaskReminder;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\Rule;
use Throwable;

class ItineraryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'type' => ['sometimes', Rule::in(['work', 'personal', 'urgent'])],
            'completed' => ['sometimes', Rule::in(['true', 'false', '1', '0'])],
            'date_from' => ['sometimes', 'date_format:Y-m-d'],
            'date_to' => ['sometimes', 'date_format:Y-m-d'],
            'week_start' => ['sometimes', 'date_format:Y-m-d'],
        ]);
        $query = $this->userTasks($request)
            ->when(isset($filters['type']), fn (Builder $builder) => $builder->where('type', $filters['type']))
            ->when(isset($filters['completed']), function (Builder $builder) use ($filters): void {
                $builder->where('completed', filter_var($filters['completed'], FILTER_VALIDATE_BOOLEAN));
            })
            ->when(isset($filters['date_from']), fn (Builder $builder) => $builder->whereDate('task_date', '>=', $filters['date_from']))
            ->when(isset($filters['date_to']), fn (Builder $builder) => $builder->whereDate('task_date', '<=', $filters['date_to']));

        if (isset($filters['week_start'])) {
            $weekStart = Carbon::createFromFormat('Y-m-d', $filters['week_start'])->startOfDay();
            $query->whereBetween('task_date', [$weekStart->toDateString(), $weekStart->copy()->addDays(6)->toDateString()]);
        }

        $tasks = $query
            ->orderBy('task_date')
            ->orderByRaw('CASE WHEN task_time IS NULL THEN 1 ELSE 0 END')
            ->orderBy('task_time')
            ->orderBy('created_at')
            ->get()
            ->map(fn (ItineraryTask $task): array => $this->taskPayload($task, true));

        return response()->json([
            'ok' => true,
            'count' => $tasks->count(),
            'tasks' => $tasks,
        ]);
    }

    public function week(Request $request): JsonResponse
    {
        $data = $request->validate([
            'week_start' => ['required', 'date_format:Y-m-d'],
        ]);
        $weekStart = Carbon::createFromFormat('Y-m-d', $data['week_start'])->startOfDay();
        $tasks = $this->userTasks($request)
            ->whereBetween('task_date', [$weekStart->toDateString(), $weekStart->copy()->addDays(6)->toDateString()])
            ->orderBy('task_date')
            ->orderByRaw('CASE WHEN task_time IS NULL THEN 1 ELSE 0 END')
            ->orderBy('task_time')
            ->get()
            ->map(fn (ItineraryTask $task): array => $this->taskPayload($task));

        return response()->json([
            'ok' => true,
            'week_start' => $weekStart->toDateString(),
            'week_end' => $weekStart->copy()->addDays(6)->toDateString(),
            'tasks' => $tasks,
        ]);
    }

    public function today(Request $request): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $today = now()->toDateString();
        $tasks = $this->userTasks($request)
            ->whereDate('task_date', $today)
            ->orderByRaw('CASE WHEN task_time IS NULL THEN 1 ELSE 0 END')
            ->orderBy('task_time')
            ->get();

        foreach ($tasks as $task) {
            if (! ItineraryNotification::where('user_id', $userId)->where('task_id', $task->id)->exists()) {
                ItineraryNotification::create([
                    'user_id' => $userId,
                    'task_id' => $task->id,
                    'type' => 'reminder',
                    'title' => $task->title,
                    'seen' => false,
                    'is_read' => false,
                ]);
            }
        }

        $classified = [
            'current' => [],
            'upcoming' => [],
            'overdue' => [],
            'no_time' => [],
            'completed' => [],
        ];
        $currentMinutes = (int) now()->format('G') * 60 + (int) now()->format('i');

        foreach ($tasks as $task) {
            $payload = $this->taskPayload($task);
            if ($task->completed) {
                $classified['completed'][] = $payload;
            } elseif ($task->task_time === null || $task->task_time === '') {
                $classified['no_time'][] = $payload;
            } else {
                [$hours, $minutes] = array_map('intval', explode(':', substr((string) $task->task_time, 0, 5)));
                $taskMinutes = $hours * 60 + $minutes;
                if ($taskMinutes <= $currentMinutes && $currentMinutes < $taskMinutes + 60) {
                    $classified['current'][] = $payload;
                } elseif ($taskMinutes < $currentMinutes) {
                    $classified['overdue'][] = $payload;
                } else {
                    $classified['upcoming'][] = $payload;
                }
            }
        }

        $unseen = DB::table('itinerary_notifications as notifications')
            ->join('itinerary_tasks as tasks', 'tasks.id', '=', 'notifications.task_id')
            ->where('notifications.user_id', $userId)
            ->where('notifications.seen', false)
            ->where('tasks.completed', false)
            ->whereDate('tasks.task_date', $today)
            ->count();

        return response()->json(array_merge([
            'ok' => true,
            'date' => $today,
            'unseen' => $unseen,
        ], $classified));
    }

    public function notifications(Request $request): JsonResponse
    {
        $today = now()->toDateString();
        $rows = DB::table('itinerary_notifications as notifications')
            ->join('itinerary_tasks as tasks', 'tasks.id', '=', 'notifications.task_id')
            ->where('notifications.user_id', $request->user()->getKey())
            ->whereDate('tasks.task_date', $today)
            ->orderByRaw('CASE WHEN tasks.task_time IS NULL THEN 1 ELSE 0 END')
            ->orderBy('tasks.task_time')
            ->get([
                'notifications.id as notif_id',
                'notifications.seen',
                'notifications.sent_at',
                'tasks.id as task_id',
                'tasks.title',
                'tasks.type',
                'tasks.task_date',
                'tasks.task_time',
                'tasks.completed',
            ]);
        $unseen = $rows->filter(fn (object $row): bool => ! (bool) $row->seen && ! (bool) $row->completed)->count();
        $notifications = $rows->map(function (object $row): array {
            return [
                'notif_id' => (int) $row->notif_id,
                'task_id' => (int) $row->task_id,
                'title' => $row->title,
                'type' => $row->type,
                'task_date' => substr((string) $row->task_date, 0, 10),
                'task_time' => $row->task_time === null ? null : substr((string) $row->task_time, 0, 5),
                'completed' => (bool) $row->completed,
                'seen' => (bool) $row->seen,
                'sent_at' => $row->sent_at,
            ];
        });

        return response()->json([
            'ok' => true,
            'unseen' => $unseen,
            'notifications' => $notifications,
        ]);
    }

    public function markNotificationSeen(Request $request, int $taskId): JsonResponse
    {
        $notification = ItineraryNotification::where('user_id', $request->user()->getKey())
            ->where('task_id', $taskId);

        if (! $notification->exists()) {
            return response()->json(['ok' => false, 'message' => 'Notificación no encontrada'], 404);
        }
        $notification->update(['seen' => true, 'seen_at' => now()]);

        return response()->json(['ok' => true, 'message' => 'Notificación marcada como vista']);
    }

    public function create(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'type' => ['sometimes', Rule::in(['work', 'personal', 'urgent'])],
            'task_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today', 'before_or_equal:'.now()->addDays(65)->toDateString()],
            'task_time' => ['nullable', 'date_format:H:i'],
            'reminder_email' => ['sometimes', 'nullable', 'email', 'max:254'],
        ]);
        $user = $request->user();
        $task = ItineraryTask::create([
            'user_id' => $user->getKey(),
            'title' => trim($data['title']),
            'description' => isset($data['description']) ? trim($data['description']) : null,
            'type' => $data['type'] ?? 'work',
            'task_date' => $data['task_date'],
            'task_time' => $data['task_time'] ?? null,
            'reminder_email' => $user->email,
            'reminder_sent' => false,
            'status' => 'pending',
        ]);
        $payload = $this->taskPayload($task->refresh());
        $confirmationSent = $this->sendTaskNotification($user, $payload, false);
        $this->processDueReminders((int) $user->getKey());

        return response()->json([
            'ok' => true,
            'task' => array_merge($payload, ['reminder_email' => $user->email]),
            'confirmation_email_sent' => $confirmationSent,
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $task = $this->findOwnedTask($request, $id);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'type' => ['required', Rule::in(['work', 'personal', 'urgent'])],
            'task_date' => ['required', 'date_format:Y-m-d'],
            'task_time' => ['nullable', 'date_format:H:i'],
        ]);
        $task->fill([
            'title' => trim($data['title']),
            'description' => isset($data['description']) ? trim($data['description']) : null,
            'type' => $data['type'],
            'task_date' => $data['task_date'],
            'task_time' => $data['task_time'] ?? null,
        ])->save();

        return response()->json(['ok' => true, 'task' => $this->taskPayload($task->refresh())]);
    }

    public function toggle(Request $request, int $id): JsonResponse
    {
        $task = $this->findOwnedTask($request, $id);
        $task->completed = ! $task->completed;
        $task->completed_at = $task->completed ? now() : null;
        $task->save();

        return response()->json([
            'ok' => true,
            'task' => [
                'id' => (int) $task->id,
                'completed' => (bool) $task->completed,
                'completed_at' => $task->completed_at,
            ],
        ]);
    }

    public function delete(Request $request, int $id): JsonResponse
    {
        $task = $this->findOwnedTask($request, $id);
        DB::transaction(function () use ($task): void {
            ItineraryNotification::where('task_id', $task->id)->where('user_id', $task->user_id)->delete();
            $task->delete();
        });

        return response()->json([
            'ok' => true,
            'message' => 'Tarea eliminada correctamente',
            'id' => (int) $id,
        ]);
    }

    public function checkReminders(Request $request): JsonResponse
    {
        $processed = $this->processDueReminders((int) $request->user()->getKey());

        return response()->json([
            'ok' => true,
            'message' => count($processed).' recordatorio(s) de 2 horas procesado(s)',
            'processed' => $processed,
        ]);
    }

    private function userTasks(Request $request): Builder
    {
        return ItineraryTask::query()->where('user_id', $request->user()->getKey());
    }

    private function findOwnedTask(Request $request, int $id): ItineraryTask
    {
        return $this->userTasks($request)->whereKey($id)->firstOrFail();
    }

    private function taskPayload(ItineraryTask $task, bool $includeUserId = false): array
    {
        $payload = [
            'id' => (int) $task->id,
            'title' => $task->title,
            'description' => $task->description,
            'type' => $task->type,
            'task_date' => substr((string) $task->task_date, 0, 10),
            'task_time' => $task->task_time === null ? null : substr((string) $task->task_time, 0, 5),
            'completed' => (bool) $task->completed,
            'completed_at' => $task->completed_at,
            'created_at' => $task->created_at,
        ];

        if ($includeUserId) {
            $payload['user_id'] = (int) $task->user_id;
            $payload['updated_at'] = $task->updated_at;
        }

        return $payload;
    }

    private function processDueReminders(int $userId): array
    {
        $user = User::findOrFail($userId);
        $candidateTasks = ItineraryTask::query()
            ->where('user_id', $userId)
            ->where('completed', false)
            ->where(function (Builder $query): void {
                $query->where('reminder_sent', false)->orWhereNull('reminder_sent');
            })
            ->whereNotNull('task_time')
            ->whereBetween('task_date', [now()->subDay()->toDateString(), now()->addDay()->toDateString()])
            ->get();
        $processed = [];

        foreach ($candidateTasks as $task) {
            $taskAt = Carbon::parse(substr((string) $task->task_date, 0, 10).' '.substr((string) $task->task_time, 0, 8));
            $secondsUntil = $taskAt->getTimestamp() - now()->getTimestamp();
            if ($secondsUntil < -1800 || $secondsUntil > 7500) {
                continue;
            }

            $sent = $this->sendTaskNotification($user, $this->taskPayload($task), true);
            if ($sent) {
                $task->forceFill(['reminder_sent' => true, 'reminder_sent_at' => now()])->save();
            }
            $processed[] = [
                'task_id' => (int) $task->id,
                'title' => $task->title,
                'status' => $sent ? 'sent' : 'failed',
            ];
        }

        return $processed;
    }

    private function sendTaskNotification(User $user, array $task, bool $twoHoursBefore): bool
    {
        try {
            Notification::route('mail', $user->email)->notify(
                new ItineraryTaskReminder($task, $user->nombre, $twoHoursBefore)
            );

            return true;
        } catch (Throwable $exception) {
            Log::warning('Itinerary email notification failed.', [
                'task_id' => $task['id'],
                'notification_type' => $twoHoursBefore ? 'reminder' : 'confirmation',
                'exception_class' => $exception::class,
            ]);

            return false;
        }
    }
}
