import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { CartProvider } from '@/context/CartContext';

import Layout from '@/components/layout/Layout';
import ScrollToTop from '@/components/ScrollToTop';
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";

import { AuthProvider } from "@/context/AuthContext";

import PageLoader from "@/pages/PageLoader";
const Home = lazy(() => import("@/pages/Home"));
const Events = lazy(() => import("@/pages/Events"));
const Store = lazy(() => import("@/pages/Store"));
const Order = lazy(() => import("@/pages/Order"));
const OrderConfirmation = lazy(() => import("@/pages/OrderConfirmation"));
const PlayArea = lazy(() => import("@/pages/PlayArea"));
const Pricing = lazy(() => import("@/pages/Pricing"));
const Reservations = lazy(() => import("@/pages/Reservations"));
const About = lazy(() => import("@/pages/About"));
const Contact = lazy(() => import("@/pages/Contact"));
const ProfilePage = lazy(() => import("@/pages/ProfilePage"));
const PrivacyPage = lazy(() => import("@/pages/Privacy"));
const TermsPage = lazy(() => import("@/pages/Terms"));

// Admin panel
const AdminLayout = lazy(() => import("@/admin/components/AdminLayout"));
const AdminDashboard = lazy(() => import("@/admin/pages/Dashboard"));
const AdminReservations = lazy(() => import("@/admin/pages/Reservations"));
const AdminUsers = lazy(() => import("@/admin/pages/Users"));
const AdminProducts = lazy(() => import("@/admin/pages/Products"));
const AddProduct = lazy(() => import("@/admin/pages/AddProduct"));
const EditProduct = lazy(() => import("@/admin/pages/EditProduct"));
const AdminEvents = lazy(() => import("@/admin/pages/Events"));
const EventParticipants = lazy(() => import("@/admin/pages/EventParticipants"));
const AdminOrders = lazy(() => import("@/admin/pages/Orders"));

function App() {
  const isGitHubPages = window.location.hostname.includes("github.io");
  const basename = isGitHubPages ? "/HejMistrzu-Beta" : "/";
  return (
    <>
      <AuthProvider>
        <CartProvider>
          <Router basename={basename}>
            <ScrollToTop />
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/wydarzenia" element={<Events />} />
                  <Route path="/sklep" element={<Store />} />
                  <Route path="/zamowienie" element={<Order />} />
                  <Route path="/potwierdzenie-zamowienia" element={<OrderConfirmation />} />
                  <Route path="/strefa-gier" element={<PlayArea />} />
                  <Route path="/cennik" element={<Pricing />} />
                  <Route path="/rezerwacje" element={<Reservations />} />
                  <Route path="/o-nas" element={<About />} />
                  <Route path="/kontakt" element={<Contact />} />
                  <Route path="/profil/:username" element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  } />
                  <Route path="/polityka-prywatnosci" element={<PrivacyPage />} />
                  <Route path="/regulamin" element={<TermsPage />} />
                </Route>
                <Route path="/admin" element={
                  <AdminRoute>
                    <AdminLayout />
                  </AdminRoute>
                  }
                >
                  <Route index element={<AdminDashboard />} />
                  <Route path="rezerwacje" element={<AdminReservations />} />
                  <Route path="uzytkownicy" element={<AdminUsers />} />
                  <Route path="produkty" element={<AdminProducts />} />
                  <Route path="produkty/nowy" element={<AddProduct />} />
                  <Route path="produkty/:id/edytuj" element={<EditProduct />} />
                  <Route path="eventy" element={<AdminEvents />} />
                  <Route path="uczestnicy" element={<EventParticipants />} />
                  <Route path="zamowienia" element={<AdminOrders />} />
                </Route>
              </Routes>
            </Suspense>
          </Router>
        </CartProvider>
      </AuthProvider>
    </>
  )
}

export default App