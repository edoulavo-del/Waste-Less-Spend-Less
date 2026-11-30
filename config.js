/* ===== Site settings (safe to edit on GitHub: click this file, then the pencil icon) =====
   Paste your hosted checkout links (from Stripe, for example) between the quotes. Leave a link empty to keep demo mode for that item.
   Nothing secret goes in this file: checkout links and the Supabase "anon" key are meant to be public. */
window.WLSL_CONFIG={
  links:{
    coach:  {CAD:'https://buy.stripe.com/test_9B6bJ2bZ86QrcAB9krbwk00', USD:''},   /* Coach plan */
    toolkit:{CAD:'https://buy.stripe.com/test_4gM3cw3sC7Uv3011RZbwk01', USD:''},   /* Family Savings Toolkit */
    pack5:  {CAD:'https://buy.stripe.com/test_6oUbJ2e7g3Ef301fIPbwk02', USD:''},   /* Mini spin pack (5 spins) */
    pack15: {CAD:'https://buy.stripe.com/test_00weVe9R0gr1301eELbwk03', USD:''},   /* Family spin pack (15 spins) */
    pack40: {CAD:'https://buy.stripe.com/test_6oU9AUbZ8a2D8klbszbwk04', USD:''}    /* Mega spin pack (40 spins) */
  },
  /* Accounts and cloud save (optional). Fill both to turn them on. See SETUP.md, step 2. */
  /* google:true shows a "Continue with Google" button. Turn it on only after Google is enabled in Supabase (SETUP.md, step 3a). */
  cloud:{url:'https://epagqkgjpgybniabdqni.supabase.co', anonKey:'sb_publishable_R2EwZMExkHyXNua0SkSoMw_xh0IwTL6', google:true}
};
