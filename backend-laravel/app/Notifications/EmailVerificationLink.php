<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class EmailVerificationLink extends Notification
{
    use Queueable;

    public function __construct(public readonly string $token) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = url('/api/auth/verify-email?token='.urlencode($this->token));

        return (new MailMessage)
            ->subject('Verifica tu cuenta de PortaLink')
            ->greeting('Hola '.$notifiable->nombre)
            ->line('Confirma tu correo para activar tu cuenta.')
            ->action('Verificar correo', $url)
            ->line('Este enlace vence en 24 horas y solo se puede utilizar una vez.');
    }
}
