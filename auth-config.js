/* FININT üyelik ayarları. Üç değer de BOŞSA üyelik kapalıdır ve uygulama herkese açık çalışır.
   Supabase panelinden alacağın "Project URL" ve "anon (publishable) key" gizli değildir; kodda durmaları normaldir.
   (service_role anahtarını ASLA buraya yazma.)  Turnstile "site key" de herkese açık bir değerdir; gizli olan "secret key" yalnızca Supabase paneline girilir. */
window.FININT_AUTH_CONFIG = {
  supabaseUrl: "",        // örn: "https://abcdefgh.supabase.co"
  supabaseAnonKey: "",    // "anon public" ya da "publishable" anahtar
  turnstileSiteKey: ""    // Cloudflare Turnstile "site key" (bot doğrulaması)
};
