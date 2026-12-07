<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserSite extends Model
{
    public $timestamps = false;

    protected $table = 'user_sites';

    protected $fillable = [
        'user_id',
        'site_data',
        'slug',
        'updated_at',
    ];

    protected function casts(): array
    {
        return [
            'site_data' => 'array',
            'updated_at' => 'datetime',
        ];
    }
}
