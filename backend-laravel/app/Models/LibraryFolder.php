<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;

class LibraryFolder extends Model
{
    protected $table = 'notebook_folders';

    protected $fillable = [
        'user_id',
        'name',
        'description',
        'color',
        'icon',
        'order_index',
    ];

    public function notebooks(): HasMany
    {
        return $this->hasMany(LibraryNotebook::class, 'folder_id');
    }

    public function pages(): HasManyThrough
    {
        return $this->hasManyThrough(
            LibraryPage::class,
            LibraryNotebook::class,
            'folder_id',
            'notebook_id',
            'id',
            'id'
        );
    }
}
