<div align="center">

<img src="apps/panel/public/icons/Icon-192.png" alt="Logo de Diverso: un colibrí blanco sobre fondo verde" width="96" />

# Diverso

**Viajes por Antioquia con agencias verificadas.**

[Landing](https://diverso-landing.vercel.app) · [Panel de agencias](https://diverso-panel.vercel.app) · [Descargar la app (APK)](https://github.com/nuthelk/diverso-app-practicas/releases/latest)

</div>

## Qué es Diverso

Diverso conecta a los viajeros del Valle de Aburrá con agencias turísticas de Antioquia. Parte de un
problema concreto: la gente sí encuentra agencias, pero no confía en ellas ni en lo que publican, y por eso
no termina de comprar.

Por eso todo gira alrededor de la confianza:

- **Agencias verificadas.** Solo venden las que tienen el Registro Nacional de Turismo (RNT) vigente y la
  matrícula de Cámara de Comercio revisados.
- **Planes comparables.** Todos usan la misma ficha: precio final, qué incluye, itinerario y política de
  cancelación.
- **Cupos reales.** Dos personas no pueden comprar el último cupo a la vez.
- **Reseñas de quien viajó.** Solo opina quien reservó y ya hizo el viaje.

> Es un proyecto académico de Ingeniería de Software de la Corporación Universitaria Iberoamericana. Los pagos
> funcionan en modo prueba: no se cobra dinero real.

## La app del viajero

Buscar un plan, compararlo con otros, reservar, pagar y dejar una reseña, todo desde el celular. Por ahora se
descarga para Android.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/app-explore.png" alt="Catálogo de planes de la app" width="200" /><br /><sub>Explorar planes</sub></td>
    <td align="center"><img src="docs/screenshots/app-plan-detail.png" alt="Ficha de un plan en la app" width="200" /><br /><sub>Ficha del plan</sub></td>
    <td align="center"><img src="docs/screenshots/app-compare.png" alt="Comparador de tres planes en la app" width="200" /><br /><sub>Comparar</sub></td>
    <td align="center"><img src="docs/screenshots/app-bookings.png" alt="Historial de reservas del viajero en la app" width="200" /><br /><sub>Mis reservas</sub></td>
  </tr>
</table>

## El panel de agencias

Cada agencia publica sus planes, maneja fechas y cupos, ve quién viaja, responde reseñas y sigue sus ventas. El
equipo de Diverso usa el mismo panel para verificar a las agencias.

![Resumen del panel con las próximas salidas y las cifras de la agencia](docs/screenshots/panel-summary.png)

| Ventas de la agencia | Verificación de agencias |
|---|---|
| ![Ventas de la agencia con la comisión y el saldo de cada reserva](docs/screenshots/panel-sales.png) | ![Revisión del RNT y la matrícula de una agencia pendiente](docs/screenshots/panel-admin.png) |

<sub>Las agencias, las ventas y las reservas de las capturas son datos de demostración.</sub>

## Tecnologías

| Parte | Tecnologías |
|---|---|
| App del viajero (`apps/viajero`) | React Native, Expo, Expo Router, TypeScript |
| Panel de agencias (`apps/panel`) | React, TypeScript, Vite, React Router, Tailwind CSS, Leaflet |
| Landing (`apps/landing`) | Astro, TypeScript |
| Backend (`supabase`) | Supabase: PostgreSQL, Auth, Storage y Edge Functions |
| Pagos | Wompi, en modo prueba |
| Pruebas | Jest, Vitest, Testing Library y pruebas SQL |
| Despliegue | Vercel (panel y landing) y GitHub Releases (APK) |

Para instalarlo, correrlo o entender cómo está hecho: [guía de desarrollo](docs/guia/development.md).

## Créditos de las fotos

Las fotos que se ven en las capturas de la app son de Wikimedia Commons:

- [Río Claro](https://commons.wikimedia.org/wiki/File:Reserva_Natural_R%C3%ADo_Claro_118.jpg), de Motero colombia ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/))
- [Embalse de Guatapé](https://commons.wikimedia.org/wiki/File:Guatap%C3%A9_Colombia.jpg), de Wilc82 ([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/))
- [Puente de Occidente](https://commons.wikimedia.org/wiki/File:Puente_de_Occidente_-_Antioquia.jpg), de Toalcaraz ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/))
- [Comuna 13](https://commons.wikimedia.org/wiki/File:Comuna_13,_Medell%C3%ADn_07.jpg), de Bernard Gagnon ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/))
- [Jericó](https://commons.wikimedia.org/wiki/File:Jeric%C3%B3,_Antioquia,_Colombia.JPG), de Melissa Sanchez A. ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/))
- [Plazuela de la Chinca](https://commons.wikimedia.org/wiki/File:Plazoleta_de_la_Chinca._Templo_de_Nuestra_de_Chuiquinquir%C3%A1_01.JPG), de Jaimerios ([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/))
