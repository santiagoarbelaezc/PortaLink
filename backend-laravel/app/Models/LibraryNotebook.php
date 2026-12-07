<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LibraryNotebook extends Model
{
    protected $table = 'notebook_modules';

    protected $fillable = [
        'folder_id',
        'user_id',
        'title',
        'description',
        'color',
        'icon',
        'is_favorite',
        'order_index',
    ];

    protected function casts(): array
    {
        return [
            'is_favorite' => 'boolean',
        ];
    }

    public function folder(): BelongsTo
    {
        return $this->belongsTo(LibraryFolder::class, 'folder_id');
    }

    public function pages(): HasMany
    {
        return $this->hasMany(LibraryPage::class, 'notebook_id');
    }
}
