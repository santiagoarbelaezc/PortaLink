<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Integrations\CloudinaryImageUploader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class IntegrationController extends Controller
{
    public function uploadPublicImage(Request $request, CloudinaryImageUploader $uploader): JsonResponse
    {
        $data = $request->validate([
            'image' => ['required', 'file', 'max:5120', 'mimetypes:image/jpeg,image/png,image/webp,image/gif,image/avif'],
        ]);

        try {
            $image = $uploader->upload($data['image']);
        } catch (RuntimeException) {
            return response()->json([
                'ok' => false,
                'message' => 'El servicio de imágenes públicas no está disponible.',
            ], 503);
        }

        return response()->json([
            'ok' => true,
            'message' => 'Imagen pública subida correctamente.',
            'data' => $image,
        ]);
    }
}
