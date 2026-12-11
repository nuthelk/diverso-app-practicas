import * as Haptics from 'expo-haptics';

import {
  DiversoError,
  DocumentType,
  valuesOf,
  type Booking,
  type BookingRepository,
  type Plan,
  type PlanDate,
  type ProfileRepository,
  type Public,
} from '@/core';

import {
  COMPANIONS_INCOMPLETE,
  DECLARATION_REQUIRED,
  companionsMessages,
  draftAt,
  initialCompanionsForm,
  reviewCompanions,
  setCompanionDocumentType,
  setCompanionField,
  type CompanionField,
  type CompanionsForm,
} from '../model/companions-form';
import { PaymentOutcome, type OpenPayment } from '../model/payment-outcome';
import { travelerDetailsMissing } from '../model/traveler-details-gate';
import { useLiveState } from './use-live-state';

/** Máximo de personas por reserva. */
export const MAX_TRAVELERS = 20;

/** Lo que se paga con [pay] cuando no es la fecha del checkout: la reserva pendiente que el viajero ya tenía. */
export const PENDING_BOOKING = 'pendingBooking';

/**
 * Qué paga [pay]: la fecha del checkout (crea la reserva una sola vez y la reutiliza en cada
 * reintento) o [PENDING_BOOKING] («Completar pago» del aviso: la retoma sin crear otra).
 */
export type PaymentTarget = PlanDate | typeof PENDING_BOOKING;

const CLOSED_MESSAGE =
  'Cerraste el pago antes de terminar. Si ya pagaste, toca «Ya pagué, verificar»; ' +
  'si no, vuelve a intentarlo (tus cupos siguen retenidos unos minutos).';

/** `HapticFeedback.mediumImpact()`: en web (o sin motor de vibración) no hace nada. */
function vibrateMedium(): void {
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  } catch {
    // Sin soporte en esta plataforma.
  }
}

interface CheckoutState {
  /** Hay una reserva, un pago o una cancelación en curso: los botones se bloquean. */
  processing: boolean;
  /** Web: la misma pestaña ya navega a Wompi. */
  redirected: boolean;
  /** Mensaje para el usuario del último intento que falló. */
  error: string | null;
  pax: number;
  /**
   * Reserva de este checkout (creada aquí o retomada de [pending]). Si el pago no se completa,
   * se reutiliza en el reintento y deja de poderse cambiar el número de viajeros.
   */
  bookingId: string | null;
  /**
   * Reserva pendiente de pago de esta fecha que el viajero ya tenía; mientras exista, el checkout
   * ofrece completarla o cancelarla en vez de crear otra.
   */
  pending: Booking | null;
  /**
   * La agencia canceló la salida mientras el viajero estaba aquí (`create_booking` → FECHA_CANCELADA,
   * T5): ya no hay nada que pagar y la vista lleva a elegir otra fecha. No vuelve atrás.
   */
  dateCancelled: boolean;
  /** Lo escrito en «Tus acompañantes» (con más de una persona). */
  companions: CompanionsForm;
}

/** Los acompañantes que pide la reserva en curso: una persona menos que las que viajan (quien compra). */
const companionCount = (e: CheckoutState) => Math.max((e.pending?.pax ?? e.pax) - 1, 0);

/** Código de `create_booking` (0021) para una salida que la agencia canceló. */
const DATE_CANCELLED = 'FECHA_CANCELADA';

/**
 * ViewModel del checkout (`CheckoutViewModel`): crea la reserva atómica (cupos retenidos 30 min)
 * y pide a la pasarela abrir el pago de prueba de Wompi.
 *
 * Regla anti-duplicados: por viajero y fecha hay a lo sumo UNA reserva pendiente de
 * pago. Si ya existe (p. ej. volvió atrás desde Wompi), `pay` no crea otra: expone [pending]
 * para que el viajero la complete (`pay(PENDING_BOOKING, …)`) o la cancele. [vibrate] se inyecta
 * en las pruebas.
 *
 * Datos del viajero (OK-8): sin ellos [pay] no reserva ni abre Wompi y llama a
 * [onMissingTravelerDetails] (la vista navega a «Completa tus datos» con `desde` = este checkout).
 *
 * Acompañantes (S1–S5): con más de una persona (o al completar una pendiente de varias), [pay] exige
 * además un formulario válido por acompañante (`pax − 1`, menor o mayor de edad a la fecha de la salida
 * [departure]) y la declaración de autorización; después de reservar y antes de abrir el pago los
 * guarda con `guardar_acompanantes`. Con una sola persona nada cambia. [clock] se inyecta en las pruebas.
 */
export function useCheckoutViewModel(
  {
    bookings,
    profiles,
  }: {
    bookings: Pick<Public<BookingRepository>, 'pendingBooking' | 'createBooking' | 'saveCompanions' | 'cancel'>;
    profiles: Pick<Public<ProfileRepository>, 'current'>;
  },
  {
    vibrate = vibrateMedium,
    onMissingTravelerDetails,
    departure,
    clock = () => new Date(),
  }: { vibrate?: () => void; onMissingTravelerDetails: () => void; departure: Date; clock?: () => Date },
) {
  const { state, latest, update, notify } = useLiveState<CheckoutState>(() => ({
    processing: false,
    redirected: false,
    error: null,
    pax: 1,
    bookingId: null,
    pending: null,
    dateCancelled: false,
    companions: initialCompanionsForm,
  }));

  /** El número de viajeros ya no cambia una vez hay reserva (creada o pendiente). */
  const travelersLocked = (e: CheckoutState) => e.bookingId !== null || e.pending !== null;

  const setPax = (value: number) => {
    if (travelersLocked(latest.current)) return;
    update({ pax: Math.min(Math.max(value, 1), MAX_TRAVELERS) });
  };

  /**
   * Busca (al abrir el checkout) si ya hay una reserva pendiente vigente para [planDate]. Es solo para
   * mostrar el aviso antes de pagar; la guarda real está en [pay].
   */
  const loadPending = async (planDate: PlanDate): Promise<void> => {
    try {
      update({ pending: await bookings.pendingBooking(planDate.id) }, false);
    } catch (e) {
      console.warn('CheckoutViewModel.loadPending:', e);
      update({ pending: null }, false);
    }
    notify();
  };

  const open = async (openPayment: OpenPayment) => {
    const outcome = await openPayment(latest.current.bookingId!);
    if (outcome === PaymentOutcome.redirected) update({ redirected: true }, false);
    if (outcome === PaymentOutcome.closed) update({ error: CLOSED_MESSAGE }, false);
  };

  const run = async (action: () => Promise<void>) => {
    update({ processing: true, error: null });
    vibrate();
    try {
      await action();
    } catch (e) {
      if (e instanceof DiversoError) {
        update({ error: e.userMessage, ...(e.code === DATE_CANCELLED ? { dateCancelled: true } : null) }, false);
      } else {
        console.warn('CheckoutViewModel.run:', e);
        update({ error: 'No pudimos iniciar el pago. Intenta de nuevo.' }, false);
      }
    }
    update({ processing: false });
  };

  /**
   * Reserva la fecha (una sola vez). Devuelve false si no hay que abrir el pago: ya había una
   * pendiente para esa fecha y queda el aviso.
   */
  const reserve = async (planDate: PlanDate): Promise<boolean> => {
    if (latest.current.bookingId !== null) return true;
    const existing = await bookings.pendingBooking(planDate.id);
    if (existing !== null) {
      update({ pending: existing }, false);
      return false;
    }
    try {
      const created = await bookings.createBooking({ planDateId: planDate.id, pax: latest.current.pax });
      update({ bookingId: created.bookingId }, false);
      return true;
    } catch (e) {
      // El servidor también impide la segunda pendiente (otra pestaña o dispositivo la abrió
      // entre la consulta y el alta): se muestra el mismo aviso en vez de un error.
      if (!(e instanceof DiversoError) || e.code !== 'RESERVA_PENDIENTE_EXISTENTE') throw e;
      const pending = await bookings.pendingBooking(planDate.id);
      update({ pending }, false);
      if (pending === null) throw e;
      return false;
    }
  };

  const editCompanions = (change: (form: CompanionsForm) => CompanionsForm) =>
    update({ companions: change(latest.current.companions) });

  /** Retoma [pending] («Completar pago»): mismo id y mismas personas, sin crear otra reserva. */
  const resumePending = (booking: Booking) => {
    update({ bookingId: booking.id, pax: booking.pax, pending: null }, false);
  };

  /**
   * ÚNICO punto de entrada al pago (OK-8): «Pagar con Wompi» ([target] = la fecha) y «Completar
   * pago» ([target] = [PENDING_BOOKING]) pasan por aquí. Primero exige los datos del viajero (T17):
   * si faltan, llama a [onMissingTravelerDetails] y sale SIN crear ni retomar nada (el checkout
   * queda como estaba para cuando vuelva); si el perfil no se pudo leer, sigue. Después reserva
   * (una sola vez) o retoma la pendiente, guarda los acompañantes si los hay y delega en [openPayment]
   * el cobro con Wompi. Con acompañantes incompletos sale ANTES de reservar, con el aviso en [error] y
   * los de cada campo en [companions].
   * [openPayment] dice cómo terminó: si el viajero lo cerró sin terminar queda un aviso; los
   * errores quedan en [error].
   */
  const pay = async (target: PaymentTarget, openPayment: OpenPayment): Promise<void> => {
    if (latest.current.processing || latest.current.redirected || latest.current.dateCancelled) return;
    const pending = latest.current.pending;
    if (target === PENDING_BOOKING && pending === null) return;
    await run(async () => {
      if (await travelerDetailsMissing(profiles, 'CheckoutViewModel.pay')) {
        onMissingTravelerDetails();
        return;
      }
      const review = reviewCompanions(latest.current.companions, companionCount(latest.current), departure, clock());
      if (!review.ok) {
        const form = latest.current.companions;
        update({ companions: { ...form, attempted: true, attempts: form.attempts + 1, menuOpen: null }, error: COMPANIONS_INCOMPLETE }, false);
        return;
      }
      if (target === PENDING_BOOKING) resumePending(pending!);
      else if (!(await reserve(target))) return;
      if (review.companions.length > 0) {
        await bookings.saveCompanions(latest.current.bookingId!, review.companions, true);
      }
      await open(openPayment);
    });
  };

  /**
   * Cancela [pending] (reservas-cancelar: sin pago no hay reembolso y se liberan los cupos) para
   * que el viajero empiece de nuevo.
   */
  const cancelPending = async (): Promise<void> => {
    const booking = latest.current.pending;
    if (booking === null || latest.current.processing) return;
    await run(async () => {
      await bookings.cancel(booking.id);
      update({ pending: null }, false);
    });
  };

  const locked = travelersLocked(state);
  const count = companionCount(state);
  const now = clock();
  const messages = companionsMessages(state.companions, count, departure, now);
  return {
    processing: state.processing,
    error: state.error,
    pax: state.pax,
    bookingId: state.bookingId,
    pending: state.pending,
    dateCancelled: state.dateCancelled,
    canRemoveTraveler: !locked && state.pax > 1,
    /** Se puede sumar otra persona mientras haya [availableSpots] en la fecha y no se pase del máximo. */
    canAddTraveler: (availableSpots: number) => !locked && state.pax < availableSpots && state.pax < MAX_TRAVELERS,
    /**
     * «Pagar con Wompi» se bloquea mientras algo está en curso, hay una pendiente por resolver,
     * (web) la misma pestaña ya navega a Wompi (un segundo toque antes de que la página se
     * descargue abriría otro intento de pago de la misma reserva) o la agencia canceló la salida.
     */
    canPay: !state.processing && !state.redirected && state.pending === null && !state.dateCancelled,
    total: (plan: Plan) => plan.priceCop * state.pax,
    setPax,
    loadPending,
    pay,
    cancelPending,
    /** «Tus acompañantes»: un formulario por acompañante (`pax − 1`) y la declaración. */
    companions: {
      count,
      forms: messages.map((errors, index) => ({
        ...draftAt(state.companions, index),
        menuOpen: state.companions.menuOpen === index,
        errors,
      })),
      documentTypes: valuesOf(DocumentType),
      authorization: state.companions.authorization,
      authorizationError: state.companions.attempted && !state.companions.authorization ? DECLARATION_REQUIRED : null,
      attempts: state.companions.attempts,
      setField: (index: number, field: CompanionField, text: string) =>
        editCompanions((form) => setCompanionField(form, index, field, text)),
      setDocumentType: (index: number, type: DocumentType) =>
        editCompanions((form) => setCompanionDocumentType(form, index, type)),
      toggleMenu: (index: number) =>
        editCompanions((form) => ({ ...form, menuOpen: form.menuOpen === index ? null : index })),
      closeMenu: () => editCompanions((form) => (form.menuOpen === null ? form : { ...form, menuOpen: null })),
      setAuthorization: (value: boolean) => editCompanions((form) => ({ ...form, authorization: value })),
    },
  };
}
