<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class PublicPageController extends Controller
{
    public function home(): Response
    {
        return Inertia::render('Public/Home');
    }

    public function about(): Response
    {
        return Inertia::render('Public/About');
    }

    public function features(): Response
    {
        return Inertia::render('Public/Features/Index');
    }

    public function featurePos(): Response
    {
        return Inertia::render('Public/Features/PosAndCash');
    }

    public function featureDelivery(): Response
    {
        return Inertia::render('Public/Features/DeliveryAndShipping');
    }

    public function featureWhatsapp(): Response
    {
        return Inertia::render('Public/Features/WhatsappAi');
    }

    public function featureInventory(): Response
    {
        return Inertia::render('Public/Features/InventoryAndCrm');
    }

    public function featureNfce(): Response
    {
        return Inertia::render('Public/Features/Nfce');
    }

    public function segments(): Response
    {
        return Inertia::render('Public/Segments/Index');
    }

    public function segmentRestaurants(): Response
    {
        return Inertia::render('Public/Segments/Restaurants');
    }

    public function segmentPizzerias(): Response
    {
        return Inertia::render('Public/Segments/Pizzerias');
    }

    public function segmentMarkets(): Response
    {
        return Inertia::render('Public/Segments/Markets');
    }

    public function segmentRetail(): Response
    {
        return Inertia::render('Public/Segments/Retail');
    }

    public function plans(): Response
    {
        return Inertia::render('Public/Plans');
    }

    public function contact(): Response
    {
        return Inertia::render('Public/Contact');
    }

    public function terms(): Response
    {
        return Inertia::render('Public/Legal/Terms');
    }

    public function privacy(): Response
    {
        return Inertia::render('Public/Legal/Privacy');
    }
}
