<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ItineraryTaskReminder extends Notification
{
    use Queueable;

    public function __construct(
        public readonly array $task,
        public readonly string $userName,
        public readonly bool $twoHoursBefore = false,
    ) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $subject = $this->twoHoursBefore
            ? 'Recordatorio: actividad próxima'
            : 'Actividad agregada a tu itinerario';

        $mail = (new MailMessage)
            ->subject($subject)
            ->greeting('Hola '.$this->userName)
            ->line($this->twoHoursBefore
                ? 'Tu actividad está próxima.'
                : 'Agregaste una actividad a tu itinerario.')
            ->line('Actividad: '.$this->task['title'])
            ->line('Fecha: '.$this->task['task_date']);

        if ($this->task['task_time'] !== null) {
            $mail->line('Hora: '.$this->task['task_time']);
        }

        if (! empty($this->task['description'])) {
            $mail->line('Descripción: '.$this->task['description']);
        }

        return $mail;
    }
}
