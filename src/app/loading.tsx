export default function Loading() {
  // In-flow, full-viewport-height placeholder. While a page's server data is
  // pending, this holds the layout open so the divider/footer below <main>
  // stay out of the viewport; when the streamed page swaps in, nothing that is
  // currently visible moves (CLS). A position:fixed overlay here would reserve
  // zero in-flow height and let the footer paint right under the header, then
  // get shoved down by the arriving page — a large layout shift on every load.
  return <div style={{ minHeight: '100vh' }} aria-busy="true" />;
}
