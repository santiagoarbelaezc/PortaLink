<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ItineraryNotification extends Model
{
    public $timestamps = false;

    protected $table = 'itinerary_notifications';

    protected $fillable = [
        'user_id',
        'task_id',
        'type',
        'title',
        'message',
        'is_read',
        'seen',
        'seen_at',
    ];

    protected function casts(): array
    {
        return [
            'is_read' => 'boolean',
            'seen' => 'boolean',
            'seen_at' => 'datetime',
        ];
    }
}
