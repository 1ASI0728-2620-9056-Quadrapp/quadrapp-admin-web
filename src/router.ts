import { createRouter, createWebHistory, type RouteLocationNormalized, type RouterHistory } from 'vue-router'
import { activeSession, type ActiveSession } from './session'
import AppShell from './components/AppShell.vue'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    /** Reachable with or without a session (the invitation link). */
    public?: boolean
  }
}

export const platformRole = 'PLATFORM_ADMIN'

/** Only PLATFORM_ADMIN uses the console; other sessions see the forbidden page. */
export function resolveAccess(to: RouteLocationNormalized, session: ActiveSession | null) {
  if (to.meta.public) return true
  if (!session) return to.name === 'login' ? true : { name: 'login' }
  const allowed = session.user.role === platformRole
  if (to.name === 'login') return { name: allowed ? 'dashboard' : 'forbidden' }
  if (!allowed) return to.name === 'forbidden' ? true : { name: 'forbidden' }
  if (to.name === 'forbidden') return { name: 'dashboard' }
  return true
}

export function createAppRouter(history: RouterHistory = createWebHistory()) {
  const router = createRouter({
    history,
    routes: [
      { path: '/login', name: 'login', component: () => import('./views/LoginView.vue') },
      {
        path: '/accept-invitation',
        name: 'accept-invitation',
        component: () => import('./views/AcceptInvitationView.vue'),
        meta: { public: true },
      },
      { path: '/forbidden', name: 'forbidden', component: () => import('./views/ForbiddenView.vue') },
      {
        path: '/',
        component: AppShell,
        redirect: '/dashboard',
        children: [
          {
            path: 'dashboard',
            name: 'dashboard',
            component: () => import('./views/DashboardView.vue'),
            meta: { title: 'Dashboard general' },
          },
          {
            path: 'institutions',
            name: 'institutions',
            component: () => import('./views/InstitutionsView.vue'),
            meta: { title: 'Universidades' },
          },
          {
            path: 'institutions/:institutionId',
            name: 'institution',
            component: () => import('./views/InstitutionDetailView.vue'),
            meta: { title: 'Ficha de universidad' },
          },
          {
            path: 'devices',
            name: 'devices',
            component: () => import('./views/DevicesView.vue'),
            meta: { title: 'Inventario IoT global' },
          },
        ],
      },
      { path: '/:pathMatch(.*)*', redirect: '/' },
    ],
  })

  router.beforeEach((to) => resolveAccess(to, activeSession.value))
  return router
}

export default createAppRouter()
