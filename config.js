/* ===== Site settings (safe to edit on GitHub: click this file, then the pencil icon) =====
   Paste your hosted checkout links (from Stripe, for example) between the quotes. Leave a link empty to keep demo mode for that item.
   Nothing secret goes in this file: checkout links and the Supabase "anon" key are meant to be public. */
window.WLSL_CONFIG={
  links:{
    coach:  {CAD:'', USD:''},   /* Coach plan */
    toolkit:{CAD:'', USD:''},   /* Family Savings Toolkit */
    pack5:  {CAD:'', USD:''},   /* Mini spin pack (5 spins) */
    pack15: {CAD:'', USD:''},   /* Family spin pack (15 spins) */
    pack40: {CAD:'', USD:''}    /* Mega spin pack (40 spins) */
  },
  /* Accounts and cloud save (optional). Fill both to turn them on. See SETUP.md, step 2. */
  cloud:{url:'', anonKey:''}
};
