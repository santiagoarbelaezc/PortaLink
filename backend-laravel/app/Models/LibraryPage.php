<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LibraryPage extends Model
{
    protected $table = 'notebook_pages';

    protected $fillable = [
        'notebook_id',
        'title',
        'slug',
        'content',
        'tags',
        'is_pinned',
        'order_index',
    ];

    protected function casts(): array
    {
        return [
            'is_pinned' => 'boolean',
        ];
    }

    public function notebook(): BelongsTo
    {
        return $this->belongsTo(LibraryNotebook::class, 'notebook_id');
    }
}
