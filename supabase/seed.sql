-- ============================================================================
-- THAILOOK ACCESSORIES 88 — Initial Seed Data (6 Core Categories & Content)
-- ============================================================================

insert into public.categories (name, slug, description, sort_order) values
  ('Engine Parts', 'engine-parts', 'Pistons, racing camshafts, clutch plates, gaskets & cylinder kits', 1),
  ('Body Parts', 'body-parts', 'Carbon fairings, mudguards, CNC mirrors, seats & body kits', 2),
  ('Electronic Parts', 'electronic-parts', 'Racing ECU, CDI, iridium spark plugs, LED headlamps & gauges', 3),
  ('Frame Parts', 'frame-parts', 'Alloy swingarms, USD forks, monoshocks, brake calipers & footrests', 4),
  ('Lubricant', 'lubricant', 'Fully synthetic 4T/2T engine oil, chain lube, brake fluid & coolant', 5),
  ('Tyres', 'tyres', 'High-grip sport, touring & daily commuter tubeless tyres', 6)
on conflict (slug) do nothing;

insert into public.site_content (
  id,
  store_name,
  home_banners,
  promo_banners,
  about_us,
  contact_phone,
  whatsapp_number,
  contact_email,
  address,
  business_hours,
  map_link,
  social_links,
  footer_note
) values (
  'main',
  'THAILOOK ACCESSORIES 88',
  '[{"title": "THAILOOK ACCESSORIES 88", "subtitle": "Premium Motorcycle Parts, CNC Accessories & Performance Upgrades in Kuala Lumpur", "cta_text": "Shop Catalog", "cta_link": "/products", "image_url": ""}]'::jsonb,
  '[{"title": "Latest Promotion — Up to 35% OFF", "subtitle": "Limited-time offers on genuine racing parts, lubricants & tyres.", "cta_text": "View Promotions", "cta_link": "/promotions", "image_url": ""}]'::jsonb,
  'THAILOOK ACCESSORIES 88 is Kuala Lumpur''s trusted destination for ThaiLook CNC accessories, OEM & performance engine parts, braking upgrades, lubricants, and tyres.',
  '+60 12-880 1000',
  '60128801000',
  'sales@kedaimotorrs.my',
  'No. 88, Jalan Klang Lama, 58100 Kuala Lumpur, Malaysia.',
  'Monday – Sunday: 10:00 AM – 9:00 PM',
  'https://maps.google.com/?q=Jalan+Klang+Lama+Kuala+Lumpur',
  '{"instagram": "https://instagram.com/thailook_accessories88", "whatsapp": "https://wa.me/60128801000"}'::jsonb,
  '© 2026 THAILOOK ACCESSORIES 88. All rights reserved.'
)
on conflict (id) do nothing;
