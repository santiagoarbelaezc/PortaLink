<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserSite;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use JsonException;

class SiteController extends Controller
{
    public function mine(Request $request): JsonResponse
    {
        $site = UserSite::where('user_id', $request->user()->getKey())->first();
        if ($site === null) {
            return response()->json([
                'ok' => false,
                'message' => 'Aún no tienes una landing page generada.',
            ], 404);
        }

        return response()->json([
            'ok' => true,
            'site' => $site,
        ]);
    }

    public function save(Request $request): JsonResponse
    {
        $data = $request->validate([
            'site_data' => ['required', 'array', 'min:1'],
        ]);

        try {
            $encoded = json_encode($data['site_data'], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        } catch (JsonException) {
            return response()->json([
                'ok' => false,
                'message' => 'La estructura de site_data contiene datos no válidos.',
            ], 422);
        }

        if (strlen($encoded) > 1024 * 1024) {
            return response()->json([
                'ok' => false,
                'message' => 'La landing page supera el tamaño máximo permitido.',
            ], 413);
        }

        $user = $request->user();
        $userId = (int) $user->getKey();
        $heroName = data_get($data['site_data'], 'hero.name', 'mi-sitio');
        $name = Str::slug((string) ($user->nombre ?: $heroName));
        $slug = substr($name !== '' ? $name : 'mi-sitio', 0, 200).'-'.$userId;

        UserSite::updateOrCreate(
            ['user_id' => $userId],
            [
                'site_data' => $data['site_data'],
                'slug' => $slug,
                'updated_at' => now(),
            ]
        );

        return response()->json([
            'ok' => true,
            'slug' => $slug,
            'message' => 'Landing page guardada exitosamente.',
        ]);
    }

    public function show(string $slug): JsonResponse
    {
        $site = UserSite::where('slug', $slug)->first();
        if ($site === null) {
            return response()->json([
                'ok' => false,
                'message' => 'Landing page no encontrada para este enlace.',
            ], 404);
        }

        return response()->json([
            'ok' => true,
            'site' => [
                'slug' => $site->slug,
                'site_data' => $site->site_data,
                'updated_at' => $site->updated_at,
            ],
        ]);
    }
}
