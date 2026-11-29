'use client';

import { useState } from 'react';
import { Campo } from '@/components/shared/ui';
import { ESTADOS_FISICOS, ESTADOS_LEGALES } from '@/domain/enums';

type Valores = Record<string, string | number | null | undefined>;

export function CamposGenerales({ v = {}, sucursales }: { v?: Valores; sucursales: { id: string; nombre: string }[] }) {
  const t = (n: string, label: string, type = 'text', extra: object = {}) => (
    <Campo etiqueta={label}><input name={n} type={type} defaultValue={(v[n] ?? '') as string} className="campo" {...extra} /></Campo>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Campo etiqueta="Sucursal"><select name="sucursal_id" defaultValue={(v.sucursal_id as string) ?? sucursales[0]?.id} className="campo">{sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></Campo>
      <Campo etiqueta="Tipo"><select name="tipo" defaultValue={(v.tipo as string) ?? 'Casa'} className="campo">{['Casa', 'Departamento', 'Local', 'Terreno', 'Oficina', 'Bodega'].map((x) => <option key={x}>{x}</option>)}</select></Campo>
      {t('titulo', 'Título comercial', 'text', { required: true, minLength: 3 })}
      {t('calle', 'Calle', 'text', { required: true })}
      {t('num_exterior', 'Número exterior', 'text', { required: true })}
      {t('num_interior', 'Número interior')}
      {t('colonia', 'Colonia', 'text', { required: true })}
      {t('municipio', 'Municipio', 'text', { required: true })}
      {t('estado', 'Estado', 'text', { required: true })}
      {t('codigo_postal', 'Código postal', 'text', { required: true, pattern: '\\d{5}' })}
      {t('latitud', 'Latitud', 'number', { step: 'any', min: -90, max: 90 })}
      {t('longitud', 'Longitud', 'number', { step: 'any', min: -180, max: 180 })}
      <Campo etiqueta="Descripción" className="sm:col-span-2 lg:col-span-3"><textarea name="descripcion" rows={2} defaultValue={(v.descripcion ?? '') as string} className="campo" /></Campo>
    </div>
  );
}

export function CamposDimensiones({ v = {} }: { v?: Valores }) {
  const n = (k: string, label: string) => <Campo etiqueta={label}><input name={k} type="number" min={0} step={k.endsWith('m2') ? '0.01' : '1'} required defaultValue={(v[k] ?? 0) as number} className="campo" /></Campo>;
  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {n('terreno_m2', 'Terreno (m²)')}{n('construccion_m2', 'Construcción (m²)')}{n('recamaras', 'Recámaras')}{n('banos_completos', 'Baños completos')}
      {n('medios_banos', 'Medios baños')}{n('estacionamientos', 'Estacionamientos')}{n('niveles', 'Niveles')}{n('antiguedad', 'Antigüedad (años)')}
      <Campo etiqueta="Estado físico"><select name="estado_fisico" defaultValue={(v.estado_fisico as string) ?? 'Bueno'} className="campo">{ESTADOS_FISICOS.map((x) => <option key={x}>{x}</option>)}</select></Campo>
      <Campo etiqueta="Estado legal"><select name="estado_legal" defaultValue={(v.estado_legal as string) ?? 'Escriturado'} className="campo">{ESTADOS_LEGALES.map((x) => <option key={x}>{x}</option>)}</select></Campo>
    </div>
  );
}

export function CamposCondiciones({ v = {} }: { v?: Valores }) {
  const [mod, setMod] = useState((v.modalidad as string) ?? 'Venta');
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Campo etiqueta="Modalidad"><select name="modalidad" value={mod} onChange={(e) => setMod(e.target.value)} className="campo"><option>Venta</option><option>Renta</option></select></Campo>
      <Campo etiqueta={mod === 'Renta' ? 'Renta mensual' : 'Precio'}><input name="precio" type="number" step="0.01" min={0} required defaultValue={(v.precio ?? '') as string} className="campo" /></Campo>
      <Campo etiqueta="Moneda"><select name="moneda" defaultValue={(v.moneda as string) ?? 'MXN'} className="campo"><option>MXN</option><option>USD</option></select></Campo>
      {mod === 'Renta' && (<>
        <Campo etiqueta="Depósito"><input name="deposito" type="number" step="0.01" min={0} defaultValue={(v.deposito ?? '') as string} className="campo" /></Campo>
        <Campo etiqueta="Mantenimiento"><input name="mantenimiento" type="number" step="0.01" min={0} defaultValue={(v.mantenimiento ?? '') as string} className="campo" /></Campo>
        <Campo etiqueta="Plazo mínimo (meses)"><input name="plazo_minimo_meses" type="number" min={1} defaultValue={(v.plazo_minimo_meses ?? '') as string} className="campo" /></Campo>
      </>)}
      <Campo etiqueta="Condiciones comerciales" className="sm:col-span-3"><textarea name="condiciones" rows={2} defaultValue={(v.condiciones ?? '') as string} className="campo" /></Campo>
    </div>
  );
}
