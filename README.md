# Live Weather Dashboard

Shows current weather and a five-day forecast for any city, using the free Open-Meteo APIs (no key needed). Built with HTML, CSS and JavaScript.

## How errors are handled

- Empty or invalid input is rejected before any API call. A debounced check warns the user while typing.
- An unknown city shows "City not found".
- A failed or timed-out request (10 seconds) shows "Network problem".
- Every response is checked with `res.ok` before its JSON is read.
- The Search button is disabled while loading and enabled again in `finally`.
- API and user text is displayed with `textContent`.
