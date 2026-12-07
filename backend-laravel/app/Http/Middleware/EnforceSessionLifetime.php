<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnforceSessionLifetime
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->hasSession() && $request->session()->has('auth_absolute_expires_at')) {
            $expiresAt = (int) $request->session()->get('auth_absolute_expires_at');

            if (now()->getTimestamp() >= $expiresAt) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                return response()->json([
                    'valid' => false,
                    'message' => 'La sesión expiró. Inicia sesión nuevamente.',
                ], 401);
            }
        }

        return $next($request);
    }
}
