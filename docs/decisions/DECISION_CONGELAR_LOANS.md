# DECISIÓN: congelar `loans` (Flutter) y evolucionar solo `my-lends` (PWA)

**Fecha:** 2026-12-15
**Status:** Aceptado
**Autores:** Freddy + asistente

---

## Contexto

MyLends existe en dos repos que resuelven lo mismo, con servicios en la nube distintos y datos separados:

- `my-lends` (este repo): PWA en React 18 + Ant Design 5, con Firebase Realtime Database y Firebase Auth. Desde 2024-07.
- `loans` (`github.com/Freddymhs/loans`): app Flutter con Clean Architecture de 4 capas, BLoC y Supabase, descrita como "versión mejorada de lends". Desde 2025-12.

Ninguno tiene backend propio: los dos son un cliente sobre un servicio de nube.

## Decisión

- `loans` se conserva, pero **sin nuevas evoluciones**: queda como logro de arquitectura Flutter (Clean Architecture + BLoC).
- Toda mejora futura de MyLends va **solo a `my-lends`**.

## Por qué

- La PWA es la que funciona bien y la que se quiere evolucionar.
- `loans` fue un intento: no se quiere mantener dos apps con datos separados.
- Reflexión de Freddy: `loans` quizá debió usar Firebase serverless en vez de Supabase, para compartir backend con la PWA.

## Consecuencia

- En `resume.json`, la entrada "MyLends(Loans)" queda como proyecto cerrado y "MyLends PWA" es la que sigue activa.
