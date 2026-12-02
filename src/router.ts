import { createRouter, createWebHistory } from 'vue-router'
import { activeSession } from './session'
import AppShell from './components/AppShell.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue') },
    {
      path: '/',
      component: AppShell,
      redirect: '/dashboard',
      children: [
        {
          path: 'dashboard',
          name: 'dashboard',
          component: () => import('./views/DashboardView.vue'),
          meta: { title: 'Inicio de operación' },
        },
        {
          path: 'lots',
          name: 'lots',
          component: () => import('./views/LotsView.vue'),
          meta: { title: 'Estacionamientos y layout', adminOnly: true },
        },
        {
          path: 'devices',
          name: 'devices',
          component: () => import('./views/DevicesView.vue'),
          meta: { title: 'Dispositivos e incidencias' },
        },
        {
          path: 'analytics',
          name: 'analytics',
          component: () => import('./views/AnalyticsView.vue'),
          meta: { title: 'Analítica y precisión', adminOnly: true },
        },
        {
          path: 'calendar',
          name: 'calendar',
          component: () => import('./views/CalendarView.vue'),
          meta: { title: 'Calendario del campus', adminOnly: true },
        },
        {
          path: 'team',
          name: 'team',
          component: () => import('./views/TeamView.vue'),
          meta: { title: 'Equipo y dominios', adminOnly: true },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach((to) => {
  const session = activeSession.value
  if (to.name !== 'login' && !session) return { name: 'login' }
  if (to.name === 'login' && session) return { name: 'dashboard' }
  if (to.meta.adminOnly && session?.user.role !== 'ADMIN') {
    return { name: 'dashboard' }
  }
  if (session && !['ADMIN', 'OPERATOR'].includes(session.user.role)) {
    return { name: 'login', query: { reason: 'role' } }
  }
  return true
})

export default router
