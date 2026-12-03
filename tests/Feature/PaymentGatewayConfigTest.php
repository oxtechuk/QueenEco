<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Services\Payments\MoyasarGateway;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Gateways must read credentials through config() so they keep working once
 * production runs `php artisan optimize` (env() is null after config:cache).
 */
class PaymentGatewayConfigTest extends TestCase
{
    use RefreshDatabase;

    public function test_moyasar_uses_configured_credentials_and_frontend_url(): void
    {
        config([
            'services.moyasar.secret_key' => 'sk_test_123',
            'services.frontend_url' => 'https://shop.example.com/',
        ]);
        Http::fake(['api.moyasar.com/*' => Http::response(['id' => 'inv_1', 'url' => 'https://pay.example/inv_1'])]);

        $order = Order::factory()->create(['total' => 250]);
        $session = app(MoyasarGateway::class)->createSession($order);

        $this->assertSame('https://pay.example/inv_1', $session['paymentUrl']);
        Http::assertSent(fn (Request $request): bool => $request->hasHeader('Authorization', 'Basic '.base64_encode('sk_test_123:'))
            && $request['callback_url'] === "https://shop.example.com/checkout?order={$order->number}"
            && $request['amount'] === 25000);
    }

    public function test_moyasar_without_credentials_does_not_call_the_api(): void
    {
        config(['services.moyasar.secret_key' => null]);
        Http::fake();

        $session = app(MoyasarGateway::class)->createSession(Order::factory()->create());

        $this->assertNull($session['paymentUrl']);
        Http::assertNothingSent();
    }
}
