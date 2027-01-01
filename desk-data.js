/* Where the Garden's form sends what people write (desk/). Pages read it from here, so the address is in one place. */
window.GARDEN_DESK = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:8788" : "https://garden-desk.lensdesktop.workers.dev";
