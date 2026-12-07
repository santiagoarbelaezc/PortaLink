<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class MessagesController extends Controller
{
    private const ALLOWED_EMAIL_DOMAINS = [
        'gmail.com',
        'hotmail.com',
        'hotmail.es',
        'outlook.com',
        'outlook.es',
        'yahoo.com',
        'yahoo.es',
        'icloud.com',
        'live.com',
    ];

    public function send(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['nullable', 'required_without:nombre', 'string', 'min:2', 'max:255'],
            'nombre' => ['nullable', 'required_without:name', 'string', 'min:2', 'max:255'],
            'email' => ['nullable', 'required_without:correo', 'email:rfc', 'max:254'],
            'correo' => ['nullable', 'required_without:email', 'email:rfc', 'max:254'],
            'subject' => ['nullable', 'string', 'max:255'],
            'asunto' => ['nullable', 'string', 'max:255'],
            'message' => ['nullable', 'required_without:mensaje', 'string', 'min:10', 'max:10000'],
            'mensaje' => ['nullable', 'required_without:message', 'string', 'min:10', 'max:10000'],
        ]);

        $name = trim((string) ($data['name'] ?? $data['nombre'] ?? ''));
        $email = strtolower(trim((string) ($data['email'] ?? $data['correo'] ?? '')));
        $subject = trim((string) ($data['subject'] ?? $data['asunto'] ?? 'Contacto desde PortaLink Web'));
        $message = trim((string) ($data['message'] ?? $data['mensaje'] ?? ''));
        $domain = strtolower(substr(strrchr($email, '@') ?: '', 1));

        if (! in_array($domain, self::ALLOWED_EMAIL_DOMAINS, true)) {
            return response()->json([
                'ok' => false,
                'message' => 'Solo se admiten correos con dominios válidos (@gmail.com, @hotmail.com, @outlook.com, etc.)',
            ], 422);
        }

        ContactMessage::create([
            'name' => $name,
            'email' => $email,
            'subject' => $subject !== '' ? $subject : 'Contacto desde PortaLink Web',
            'message' => $message,
            'status' => 'UNREAD',
        ]);

        return response()->json([
            'ok' => true,
            'message' => 'Mensaje enviado correctamente',
        ], 201);
    }

    public function index(): JsonResponse
    {
        $messages = ContactMessage::query()
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (ContactMessage $message): array => $this->messagePayload($message));

        return response()->json($messages);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $statusInput = $request->input('status', 'read');
        if (is_string($statusInput)) {
            $request->merge(['status' => strtolower(trim($statusInput))]);
        }
        $data = $request->validate([
            'status' => ['required', 'string', Rule::in(['unread', 'read', 'replied', 'responded', 'archived'])],
        ]);
        $status = $data['status'] === 'replied' || $data['status'] === 'responded'
            ? 'RESPONDED'
            : strtoupper($data['status']);
        $message = ContactMessage::findOrFail($id);
        $message->forceFill(['status' => $status])->save();

        return response()->json([
            'ok' => true,
            'message' => 'Estado actualizado',
            'status' => $status === 'RESPONDED' ? 'replied' : strtolower($status),
        ]);
    }

    public function delete(Request $request, int $id): JsonResponse
    {
        ContactMessage::findOrFail($id)->delete();

        return response()->json([
            'ok' => true,
            'message' => 'Mensaje eliminado',
        ]);
    }

    private function messagePayload(ContactMessage $message): array
    {
        $status = strtolower((string) ($message->status ?? 'UNREAD'));

        return [
            'id' => (int) $message->id,
            'nombre' => $message->name,
            'correo' => $message->email,
            'asunto' => $message->subject ?? 'Contacto desde PortaLink Web',
            'mensaje' => $message->message,
            'name' => $message->name,
            'email' => $message->email,
            'subject' => $message->subject ?? '',
            'message' => $message->message,
            'status' => $status === 'responded' ? 'replied' : $status,
            'created_at' => $message->created_at,
        ];
    }
}
