<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class SystemConfigController extends Controller
{
    private const DEFAULTS = [
        'currency' => 'COP',
        'language' => 'es',
        'timeFormat' => '12h',
        'emailReminders' => false,
        'feedbackLoop' => false,
        'overdueAlerts' => true,
        'chatbotName' => 'Rotbot',
        'assistantPersonality' => 'formal',
        'maintenanceMode' => false,
    ];

    private const VALIDATION_RULES = [
        'currency' => ['sometimes', 'string', 'in:COP,USD,EUR,MXN'],
        'language' => ['sometimes', 'string', 'in:es,en,pt'],
        'timeFormat' => ['sometimes', 'string', 'in:12h,24h'],
        'emailReminders' => ['sometimes', 'boolean'],
        'feedbackLoop' => ['sometimes', 'boolean'],
        'overdueAlerts' => ['sometimes', 'boolean'],
        'chatbotName' => ['sometimes', 'string', 'min:1', 'max:80'],
        'assistantPersonality' => ['sometimes', 'string', 'in:formal,friendly,concise'],
        'maintenanceMode' => ['sometimes', 'boolean'],
    ];

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->settings());
    }

    public function showLegacy(Request $request): JsonResponse
    {
        return response()->json(['settings' => $this->settings(true)]);
    }

    public function update(Request $request): JsonResponse
    {
        $input = $request->all();
        if (array_key_exists('settings', $input)) {
            if (count($input) !== 1) {
                return response()->json([
                    'message' => 'Envía la configuración dentro del objeto settings.',
                ], 422);
            }
            $input = $input['settings'];
        }

        $allowedKeys = array_keys(self::DEFAULTS);
        $rules = [
            'settings' => ['required', 'array:'.implode(',', $allowedKeys).',rotbot_active', 'min:1'],
        ];
        foreach (self::VALIDATION_RULES as $key => $fieldRules) {
            $rules['settings.'.$key] = $fieldRules;
        }
        $rules['settings.rotbot_active'] = ['sometimes', 'in:true,1'];

        $validated = Validator::make(['settings' => $input], $rules)->validate()['settings'];
        $updates = array_intersect_key($validated, self::DEFAULTS);

        DB::transaction(function () use ($updates): void {
            foreach ($updates as $key => $value) {
                DB::table('system_settings')->updateOrInsert(
                    ['key' => $key],
                    ['value' => json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE), 'updated_at' => now()]
                );
            }
        });

        $settings = $this->settings();
        if (array_key_exists('settings', $request->all())) {
            return response()->json(['message' => 'Configuraciones actualizadas']);
        }

        return response()->json(['ok' => true, 'settings' => $settings]);
    }

    private function settings(bool $includeReadOnly = false): array
    {
        $settings = self::DEFAULTS;
        $stored = DB::table('system_settings')
            ->whereIn('key', array_keys(self::DEFAULTS))
            ->pluck('value', 'key');

        foreach (self::DEFAULTS as $key => $default) {
            if (! $stored->has($key)) {
                continue;
            }

            $value = $stored->get($key);
            $decoded = json_decode((string) $value);
            $value = json_last_error() === JSON_ERROR_NONE ? $decoded : $value;
            $validator = Validator::make([$key => $value], [$key => self::VALIDATION_RULES[$key]]);
            if ($validator->passes()) {
                $settings[$key] = $validator->validated()[$key];
            } else {
                Log::warning('Stored system setting failed validation.', ['key' => $key]);
            }
        }

        if ($includeReadOnly) {
            $settings['rotbot_active'] = 'true';
        }

        return $settings;
    }
}
