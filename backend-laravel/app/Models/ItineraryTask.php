<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ItineraryTask extends Model
{
    protected $table = 'itinerary_tasks';

    protected $fillable = [
        'user_id',
        'title',
        'description',
        'type',
        'task_date',
        'task_time',
        'reminder_email',
        'reminder_sent',
        'reminder_sent_at',
        'status',
        'completed',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'completed' => 'boolean',
            'reminder_sent' => 'boolean',
            'completed_at' => 'datetime',
            'reminder_sent_at' => 'datetime',
        ];
    }
}
