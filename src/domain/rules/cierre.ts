import { DocumentoVersion, evaluarExpediente } from './expediente';

export interface EvaluacionSnap {
  tipo: 'credito' | 'investigacion' | 'avaluo';
  resultado: 'Aprobado' | 'Rechazado' | 'Validado' | 'Condicionado' | null;
  valor_avaluo: number | null;
  externoActivo: boolean;
}

export interface SnapshotCierre {
  tipo: 'Venta' | 'Arrendamiento';
  estadoOperacion: 'EnProceso' | 'Cerrada' | 'Cancelada';
  disponibilidad: string;
  solicitudesOperacion: string[];
  apartadoVigente: { solicitud_id: string; vencimiento: Date } | null;
  expediente: {
    /** el expediente es del seguimiento de una solicitud de esta operación, sobre el mismo inmueble */
    pertenece: boolean;
    documentos: DocumentoVersion[];
  } | null;
  partes: { papel: 'comprador' | 'vendedor' | 'arrendador' | 'arrendatario' | 'aval' }[];
  evaluaciones: EvaluacionSnap[];
  venta?: {
    modalidad_pago: 'contado' | 'financiamiento';
    evidencia_pago: string;
    formalizacion: { notario: boolean; referencia_escritura: string; fecha: Date | null; evidencia: string } | null;
  } | null;
  arrendamiento?: {
    inicio: Date; fin: Date;
    aceptacion_propietario: boolean; aceptacion_arrendatario: boolean;
    evidencia_pago: string;
  } | null;
  contrato?: { estado: 'Borrador' | 'Firmado' | 'Cancelado'; fecha_firma: Date | null; evidencia: string } | null;
}

const favorable = (r: EvaluacionSnap['resultado']) => r === 'Aprobado' || r === 'Validado';

/** Pasos 5–12 del cierre transaccional (reglas 7.5, 7.6, 7.7). Devuelve motivos exactos; vacío = puede cerrarse. */
export function motivosNoCerrable(s: SnapshotCierre, ahora = new Date()): string[] {
  const m: string[] = [];
  if (s.estadoOperacion !== 'EnProceso')
    m.push(`La operación está ${s.estadoOperacion === 'Cerrada' ? 'cerrada' : 'cancelada'}.`);

  // 5. Disponibilidad
  if (!['Disponible', 'Apartado'].includes(s.disponibilidad))
    m.push(`El inmueble no está disponible para cierre (estado actual: ${s.disponibilidad}).`);

  // 6–7. Apartado vigente
  if (s.apartadoVigente) {
    if (!s.solicitudesOperacion.includes(s.apartadoVigente.solicitud_id))
      m.push('El inmueble tiene un apartado vigente perteneciente a otra solicitud.');
    else if (s.apartadoVigente.vencimiento.getTime() < ahora.getTime())
      m.push('El apartado vinculado ya venció.');
  }

  // 8–9. Expediente y documentos
  const hayAval = s.partes.some((p) => p.papel === 'aval');
  const financiamiento = s.venta?.modalidad_pago === 'financiamiento';
  if (!s.expediente) m.push('La operación no tiene expediente asignado.');
  else if (!s.expediente.pertenece)
    m.push('El expediente asignado no corresponde a este inmueble o a las solicitudes de la operación.');
  else {
    const ev = evaluarExpediente(s.tipo === 'Venta' ? 'venta' : 'arrendamiento', s.expediente.documentos, {
      aval: hayAval,
      financiamiento,
    });
    m.push(...ev.faltantes.map((f) => `Documento — ${f}`));
  }

  // 10. Participantes
  const papeles = new Set<string>(s.partes.map((p) => p.papel));
  const requeridos = s.tipo === 'Venta' ? ['comprador', 'vendedor'] : ['arrendador', 'arrendatario'];
  for (const p of requeridos) if (!papeles.has(p)) m.push(`Falta registrar al ${p}.`);

  // 11. Evaluaciones externas
  const de = (t: EvaluacionSnap['tipo']) => s.evaluaciones.filter((e) => e.tipo === t);
  if (s.tipo === 'Venta') {
    if (!de('avaluo').some((e) => favorable(e.resultado) && e.valor_avaluo !== null && e.externoActivo))
      m.push('Falta un avalúo validado por un valuador activo.');
    if (financiamiento && !de('credito').some((e) => e.resultado === 'Aprobado'))
      m.push('El pago es con financiamiento y no hay dictamen de crédito aprobado de una entidad financiera.');
  } else {
    const aprobadas = de('investigacion').filter((e) => e.resultado === 'Aprobado').length;
    if (aprobadas === 0) m.push('Falta una investigación del arrendatario aprobada.');
    else if (hayAval && aprobadas < 2)
      m.push('Hay aval registrado: se requiere investigación aprobada del candidato y del aval.');
  }

  // 12. Formalización notarial / contrato
  if (s.tipo === 'Venta') {
    const v = s.venta;
    if (!v) m.push('Faltan los datos de la venta (modalidad de pago).');
    else {
      if (v.modalidad_pago === 'contado' && !v.evidencia_pago) m.push('El pago es de contado y falta la evidencia de pago.');
      const f = v.formalizacion;
      if (!f) m.push('Falta registrar la formalización notarial.');
      else {
        if (!f.notario) m.push('Falta asignar notario.');
        if (!f.referencia_escritura.trim()) m.push('Falta el número o referencia de escritura.');
        if (!f.fecha) m.push('Falta la fecha de formalización.');
        if (!f.evidencia) m.push('Falta la constancia notarial.');
      }
    }
  } else {
    const a = s.arrendamiento;
    if (!a) m.push('Faltan los datos del arrendamiento.');
    else {
      if (!a.aceptacion_propietario) m.push('Falta la aceptación del propietario.');
      if (!a.aceptacion_arrendatario) m.push('Falta la aceptación del arrendatario.');
      if (!(a.inicio.getTime() < a.fin.getTime())) m.push('La fecha de inicio debe ser anterior a la fecha de fin.');
      if (!a.evidencia_pago) m.push('Falta la evidencia de pago inicial.');
    }
    const c = s.contrato;
    if (!c || c.estado !== 'Firmado' || !c.fecha_firma || !c.evidencia) m.push('Falta el contrato firmado y registrado.');
  }
  return m;
}
