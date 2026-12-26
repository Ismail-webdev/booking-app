import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/600.css";
import "./styles.css";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AdminLayout } from "./pages/AdminLayout";
import { BookPage } from "./pages/BookPage";
import { BookingsPage } from "./pages/BookingsPage";
import { ManagePage } from "./pages/ManagePage";
import { SchedulePage } from "./pages/SchedulePage";
import { ServicesPage } from "./pages/ServicesPage";

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<BookPage />} />
      <Route path="/booking/:ref" element={<ManagePage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<SchedulePage />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="services" element={<ServicesPage />} />
      </Route>
      <Route path="*" element={<main className="narrow"><h1>Page not found</h1><a href="/">Book a repair</a></main>} />
    </Routes>
  </BrowserRouter>,
);
