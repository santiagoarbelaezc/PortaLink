<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'groq' => [
        'api_key' => env('GROQ_API_KEY_CODE_CHECK') ?: env('GROQ_API_KEY_PRIMARY'),
        'api_keys' => array_values(array_filter([
            env('GROQ_API_KEY_PRIMARY'),
            env('GROQ_API_KEY_COPILOT'),
            env('GROQ_API_KEY_CODE_CHECK'),
            env('GROQ_API_KEY_FALLBACK'),
            env('GROQ_API_KEY_CONSULTING'),
            env('GROQ_API_KEY'),
            env('GROQ_API_KEY_1'),
            env('GROQ_API_KEY_2'),
            env('GROQ_API_KEY_3'),
            env('GROQ_API_KEY_4'),
            env('GROQ_API_KEY_5'),
        ], static fn (mixed $key): bool => is_string($key) && $key !== '')),
        'model' => env('GROQ_CODE_MODEL', 'openai/gpt-oss-120b'),
        'chat_model' => env('GROQ_MODEL', 'llama-3.3-70b-versatile'),
        'max_tokens' => (int) env('GROQ_MAX_TOKENS', 4096),
        'temperature' => (float) env('GROQ_TEMPERATURE', 0.6),
    ],

    'gemini' => [
        'api_keys' => array_values(array_filter([
            env('GEMINI_API_KEY'),
            env('GEMINI_API_KEY_1'),
            env('GEMINI_API_KEY_2'),
            env('GEMINI_API_KEY_3'),
            env('GEMINI_API_KEY_4'),
            env('GEMINI_API_KEY_5'),
        ], static fn (mixed $key): bool => is_string($key) && $key !== '')),
        'model' => env('GEMINI_MODEL', 'gemini-2.5-flash'),
    ],

    'elevenlabs' => [
        'api_keys' => array_values(array_filter([
            env('ELEVENLABS_API_KEY'),
            env('ELEVENLABS_API_KEY_2'),
            env('ELEVENLABS_API_KEY_3'),
        ], static fn (mixed $key): bool => is_string($key) && $key !== '')),
        'model' => env('ELEVENLABS_MODEL', 'eleven_turbo_v2_5'),
        'voice_id' => env('ELEVENLABS_VOICE_ID'),
    ],

    'cloudinary' => [
        'cloud_name' => env('CLOUDINARY_CLOUD_NAME'),
        'api_key' => env('CLOUDINARY_API_KEY'),
        'api_secret' => env('CLOUDINARY_API_SECRET'),
        'public_folder' => env('CLOUDINARY_PUBLIC_FOLDER', 'portalink_public'),
    ],

    'chat' => [
        'context_messages_limit' => (int) env('CONTEXT_MESSAGES_LIMIT', 20),
        'rate_limit_enabled' => (bool) env('RATE_LIMIT_ENABLED', true),
        'rate_limit_user' => (int) env('RATE_LIMIT_USER', 100),
        'rate_limit_anonymous' => (int) env('RATE_LIMIT_ANONYMOUS', 20),
    ],

    'robot' => [
        'tts_daily_limit_anonymous' => (int) env('ROBOT_TTS_DAILY_LIMIT', 30),
        'tts_daily_limit_user' => (int) env('ROBOT_TTS_DAILY_LIMIT_USER', 120),
        'stt_daily_limit_anonymous' => (int) env('ROBOT_STT_DAILY_LIMIT', 30),
        'stt_daily_limit_user' => (int) env('ROBOT_STT_DAILY_LIMIT_USER', 120),
    ],

];
