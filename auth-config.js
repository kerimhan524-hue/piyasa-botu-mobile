/* FININT üyelik ayarları. Üç değer de BOŞSA üyelik kapalıdır ve uygulama herkese açık çalışır.
   Supabase panelinden alınan "Project URL" ve "publishable (anon)" anahtar gizli değildir; kodda durmaları normaldir.
   (secret / service_role anahtarını ASLA buraya yazma.)  Turnstile "site key" de herkese açık bir değerdir; gizli olan "secret key" yalnızca Supabase paneline girilir. */
window.FININT_AUTH_CONFIG = {
  supabaseUrl: "https://vnzfgtbehavwitegzgok.supabase.co",
  supabaseAnonKey: "sb_publishable_hk8q1gMCfTNHfwaPF5NowQ_O-R5nCwj",
  turnstileSiteKey: "0x4AAAAAAG46T3AZtxO4qsoY"
};
