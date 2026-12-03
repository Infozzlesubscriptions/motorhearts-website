// This is a public GA4 measurement ID, not a Google Tag Manager container ID.
export const GA_MEASUREMENT_ID = "G-F2ZTZ2RTVH";
export const GA_SCRIPT_URL = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;

export const GA_INITIALIZATION = `
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${GA_MEASUREMENT_ID}');
`;
