<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class LibraryImage extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $table = 'library_images';

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'user_id',
        'path',
        'mime_type',
        'width',
        'height',
        'size',
        'created_at',
    ];

    protected static function booted(): void
    {
        static::deleting(function (LibraryImage $image): void {
            $disk = Storage::disk('local');
            if ($disk->exists($image->path) && ! $disk->delete($image->path)) {
                throw new RuntimeException('No se pudo eliminar una imagen privada de la biblioteca.');
            }
        });
    }
}
