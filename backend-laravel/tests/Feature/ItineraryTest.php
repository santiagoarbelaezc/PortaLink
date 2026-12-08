<?php

namespace Tests\Feature;

use App\Models\ItineraryNotification;
use App\Models\ItineraryTask;
use App\Models\User;
use App\Notifications\ItineraryTaskReminder;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class ItineraryTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_itinerary_routes_require_authentication(): void
    {
        $this->getJson('/api/itinerary')->assertUnauthorized();
        $this->postJson('/api/itinerary/reminders/check')->assertUnauthorized();
    }

    public function test_task_crud_is_authenticated_owner_scoped_and_uses_account_email_for_reminders(): void
    {
        Notification::fake();
        $owner = User::factory()->create(['email' => 'owner@example.test']);
        $otherUser = User::factory()->create();
        $ownerToken = $owner->createToken('itinerary-owner')->plainTextToken;
        $otherToken = $otherUser->createToken('itinerary-other')->plainTextToken;
        $taskDate = now()->addDays(2)->toDateString();

        $response = $this->withToken($ownerToken)
            ->postJson('/api/itinerary', [
                'title' => 'Preparar examen',
                'description' => 'Repasar apuntes',
                'type' => 'personal',
                'task_date' => $taskDate,
                'task_time' => '10:30',
                'reminder_email' => 'someone-else@example.test',
            ])
            ->assertCreated()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('task.title', 'Preparar examen')
            ->assertJsonPath('task.reminder_email', $owner->email)
            ->assertJsonPath('confirmation_email_sent', true);
        $taskId = $response->json('task.id');

        $this->assertDatabaseHas('itinerary_tasks', [
            'id' => $taskId,
            'user_id' => $owner->id,
            'reminder_email' => $owner->email,
        ]);
        Notification::assertSentOnDemand(
            ItineraryTaskReminder::class,
            fn (ItineraryTaskReminder $notification, array $channels, object $notifiable): bool => $notifiable->routes['mail'] === $owner->email
                && ! $notification->twoHoursBefore
        );

        Auth::forgetGuards();
        $this->withToken($ownerToken)
            ->getJson('/api/itinerary')
            ->assertOk()
            ->assertJsonPath('count', 1)
            ->assertJsonPath('tasks.0.id', $taskId)
            ->assertJsonPath('tasks.0.task_time', '10:30')
            ->assertJsonMissingPath('tasks.0.reminder_email');
        $this->withToken($ownerToken)
            ->putJson('/api/itinerary/'.$taskId, [
                'title' => 'Examen preparado',
                'description' => 'Repaso final',
                'type' => 'work',
                'task_date' => $taskDate,
                'task_time' => '11:00',
            ])
            ->assertOk()
            ->assertJsonPath('task.title', 'Examen preparado')
            ->assertJsonPath('task.task_time', '11:00');
        $this->withToken($ownerToken)
            ->patchJson('/api/itinerary/'.$taskId.'/toggle')
            ->assertOk()
            ->assertJsonPath('task.completed', true);

        Auth::forgetGuards();
        $this->withToken($otherToken)->getJson('/api/itinerary')->assertJsonPath('count', 0);
        $this->withToken($otherToken)->putJson('/api/itinerary/'.$taskId, [
            'title' => 'Intento ajeno',
            'description' => null,
            'type' => 'work',
            'task_date' => $taskDate,
            'task_time' => null,
        ])->assertNotFound();
        $this->withToken($otherToken)->deleteJson('/api/itinerary/'.$taskId)->assertNotFound();

        Auth::forgetGuards();
        $this->withToken($ownerToken)->deleteJson('/api/itinerary/'.$taskId)->assertOk();
        $this->assertDatabaseMissing('itinerary_tasks', ['id' => $taskId]);
    }

    public function test_week_and_list_filters_are_validated_and_return_only_the_users_tasks(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $token = $owner->createToken('itinerary-filter')->plainTextToken;
        $weekStart = now()->startOfWeek()->toDateString();
        $task = ItineraryTask::create([
            'user_id' => $owner->id,
            'title' => 'Trabajo semanal',
            'type' => 'work',
            'task_date' => now()->startOfWeek()->addDay()->toDateString(),
            'task_time' => '09:00',
            'completed' => false,
        ]);
        ItineraryTask::create([
            'user_id' => $owner->id,
            'title' => 'Personal fuera del filtro',
            'type' => 'personal',
            'task_date' => now()->startOfWeek()->addDays(2)->toDateString(),
            'completed' => true,
        ]);
        ItineraryTask::create([
            'user_id' => $otherUser->id,
            'title' => 'Otra cuenta',
            'type' => 'work',
            'task_date' => now()->startOfWeek()->addDay()->toDateString(),
            'completed' => false,
        ]);

        $this->withToken($token)
            ->getJson('/api/itinerary?type=work&completed=false&week_start='.$weekStart)
            ->assertOk()
            ->assertJsonPath('count', 1)
            ->assertJsonPath('tasks.0.title', 'Trabajo semanal');
        $this->withToken($token)
            ->getJson('/api/itinerary/week?week_start='.$weekStart)
            ->assertOk()
            ->assertJsonPath('week_start', $weekStart)
            ->assertJsonCount(2, 'tasks');
        $this->withToken($token)->getJson('/api/itinerary/week')->assertUnprocessable();
        $this->withToken($token)->getJson('/api/itinerary?type=unknown')->assertUnprocessable();

        $this->assertDatabaseHas('itinerary_tasks', ['id' => $task->id, 'user_id' => $owner->id]);
    }

    public function test_today_classifies_tasks_and_tracks_seen_notifications_per_user(): void
    {
        Carbon::setTestNow('2026-12-07 10:30:00');
        $user = User::factory()->create();
        $token = $user->createToken('itinerary-today')->plainTextToken;
        $today = now()->toDateString();
        $tasks = [
            ['title' => 'En curso', 'task_time' => '10:00', 'completed' => false],
            ['title' => 'Próxima', 'task_time' => '11:30', 'completed' => false],
            ['title' => 'Atrasada', 'task_time' => '08:00', 'completed' => false],
            ['title' => 'Sin hora', 'task_time' => null, 'completed' => false],
            ['title' => 'Terminada', 'task_time' => '09:00', 'completed' => true],
        ];
        foreach ($tasks as $task) {
            ItineraryTask::create(array_merge($task, [
                'user_id' => $user->id,
                'type' => 'personal',
                'task_date' => $today,
            ]));
        }

        $this->withToken($token)
            ->getJson('/api/itinerary/today')
            ->assertOk()
            ->assertJsonPath('current.0.title', 'En curso')
            ->assertJsonPath('upcoming.0.title', 'Próxima')
            ->assertJsonPath('overdue.0.title', 'Atrasada')
            ->assertJsonPath('no_time.0.title', 'Sin hora')
            ->assertJsonPath('completed.0.title', 'Terminada')
            ->assertJsonPath('unseen', 4);

        $taskId = ItineraryTask::where('user_id', $user->id)->where('title', 'En curso')->value('id');
        $this->withToken($token)
            ->postJson('/api/itinerary/notifications/'.$taskId.'/seen')
            ->assertOk();
        $this->withToken($token)
            ->postJson('/api/itinerary/notifications/'.$taskId.'/seen')
            ->assertOk();
        $this->withToken($token)
            ->getJson('/api/itinerary/notifications')
            ->assertOk()
            ->assertJsonPath('unseen', 3)
            ->assertJsonCount(5, 'notifications');
        $this->assertDatabaseHas('itinerary_notifications', [
            'user_id' => $user->id,
            'task_id' => $taskId,
            'seen' => true,
        ]);
        $this->assertSame(5, ItineraryNotification::where('user_id', $user->id)->count());
    }

    public function test_reminder_check_only_sends_due_reminders_for_the_authenticated_user(): void
    {
        Carbon::setTestNow('2026-12-07 09:00:00');
        Notification::fake();
        $owner = User::factory()->create(['email' => 'owner@example.test']);
        $otherUser = User::factory()->create(['email' => 'other@example.test']);
        $token = $owner->createToken('itinerary-reminder')->plainTextToken;
        $attributes = [
            'title' => 'Sesión de estudio',
            'type' => 'work',
            'task_date' => now()->toDateString(),
            'task_time' => '10:00',
            'completed' => false,
            'reminder_sent' => false,
        ];
        $ownedTask = ItineraryTask::create($attributes + ['user_id' => $owner->id]);
        $otherTask = ItineraryTask::create($attributes + ['user_id' => $otherUser->id]);

        $this->withToken($token)
            ->postJson('/api/itinerary/reminders/check')
            ->assertOk()
            ->assertJsonPath('processed.0.task_id', $ownedTask->id)
            ->assertJsonPath('processed.0.status', 'sent');

        $this->assertDatabaseHas('itinerary_tasks', ['id' => $ownedTask->id, 'reminder_sent' => true]);
        $this->assertDatabaseHas('itinerary_tasks', ['id' => $otherTask->id, 'reminder_sent' => false]);
        Notification::assertSentOnDemand(
            ItineraryTaskReminder::class,
            fn (ItineraryTaskReminder $notification, array $channels, object $notifiable): bool => $notifiable->routes['mail'] === $owner->email
                && $notification->twoHoursBefore
        );
    }

    public function test_create_rejects_dates_outside_the_65_day_window(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('itinerary-date-window')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/itinerary', [
                'title' => 'Fecha pasada',
                'task_date' => now()->subDay()->toDateString(),
            ])
            ->assertUnprocessable();
        $this->withToken($token)
            ->postJson('/api/itinerary', [
                'title' => 'Fecha lejana',
                'task_date' => now()->addDays(66)->toDateString(),
            ])
            ->assertUnprocessable();
    }
}
