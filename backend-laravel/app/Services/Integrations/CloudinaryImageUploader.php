<?php

namespace App\Services\Integrations;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

class CloudinaryImageUploader
{
    public function upload(UploadedFile $image): array
    {
        $cloudName = config('services.cloudinary.cloud_name');
        $apiKey = config('services.cloudinary.api_key');
        $apiSecret = config('services.cloudinary.api_secret');
        $folder = config('services.cloudinary.public_folder', 'portalink_public');
        if (! $cloudName || ! $apiKey || ! $apiSecret || ! $folder) {
            throw new RuntimeException('El servicio de imágenes públicas no está configurado.');
        }

        $timestamp = now()->timestamp;
        $signature = sha1("folder={$folder}&timestamp={$timestamp}{$apiSecret}");
        $extension = strtolower($image->guessExtension() ?: 'jpg');
        $filename = Str::uuid().'.'.$extension;
        try {
            $response = Http::timeout(30)
                ->attach('file', $image->getContent(), $filename, ['Content-Type' => $image->getMimeType()])
                ->post("https://api.cloudinary.com/v1_1/{$cloudName}/image/upload", [
                    'api_key' => $apiKey,
                    'timestamp' => $timestamp,
                    'folder' => $folder,
                    'signature' => $signature,
                ]);
        } catch (ConnectionException) {
            throw new RuntimeException('El proveedor de imágenes públicas no está disponible.');
        }

        $data = $response->json();
        $secureUrl = is_array($data) ? ($data['secure_url'] ?? null) : null;
        $publicId = is_array($data) ? ($data['public_id'] ?? null) : null;
        if (! $response->successful()
            || ! is_string($secureUrl)
            || ! str_starts_with($secureUrl, 'https://')
            || ! is_string($publicId)
            || $publicId === '') {
            throw new RuntimeException('No se pudo subir la imagen pública al proveedor.');
        }

        return [
            'url' => $secureUrl,
            'secure_url' => $secureUrl,
            'public_id' => $publicId,
            'width' => (int) ($data['width'] ?? 0),
            'height' => (int) ($data['height'] ?? 0),
            'format' => (string) ($data['format'] ?? ''),
            'bytes' => (int) ($data['bytes'] ?? 0),
        ];
    }
}
