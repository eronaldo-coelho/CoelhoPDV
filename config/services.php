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
        'api_keys' => env('GROQ_API_KEYS', ''),
        'api_key' => env('GROQ_API_KEY'),
        'model' => env('GROQ_MODEL', 'llama-3.1-8b-instant'),
    ],

    'menu_import' => [
        'worker_token' => env('MENU_IMPORT_WORKER_TOKEN'),
    ],

    'asaas' => [
        'api_key' => env('ASAAS_API_KEY'),
        'base_url' => env('ASAAS_BASE_URL', 'https://api.asaas.com/v3'),
        'webhook_url' => env('ASAAS_WEBHOOK_URL', 'https://coelhopdv.com.br/api/webhook/asaas'),
        'webhook_token' => env('ASAAS_TOKEN_WEBHOOK'),
    ],

    'mercadopago' => [
        'client_id' => env('MP_CLIENT_ID'),
        'client_secret' => env('MP_CLIENT_SECRET'),
        'redirect_uri' => env('MP_REDIRECT_URI', 'https://coelhopdv.com.br/mercadopago/callback'),
        'webhook_url' => env('MP_WEBHOOK_URL', 'https://coelhopdv.com.br/mercadopago/webhook'),
        'webhook_secret' => env('MP_WEBHOOK_SECRET'),
    ],

];
