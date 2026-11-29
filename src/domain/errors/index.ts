/** Error de negocio con código estable y lista de motivos legibles para el usuario. */
export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly motivos: string[] = [],
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export class AutorizacionError extends DomainError {
  constructor(message: string, code = 'NO_AUTORIZADO') {
    super(code, message);
    this.name = 'AutorizacionError';
  }
}

export class NoEncontradoError extends DomainError {
  constructor(entidad: string) {
    super('NO_ENCONTRADO', `${entidad} no encontrado.`);
    this.name = 'NoEncontradoError';
  }
}

export class ValidacionError extends DomainError {
  constructor(message: string, motivos: string[] = []) {
    super('VALIDACION', message, motivos);
    this.name = 'ValidacionError';
  }
}

/** Una regla de negocio impide la acción; `motivos` dice exactamente qué falta. */
export class ReglaNegocioError extends DomainError {
  constructor(code: string, message: string, motivos: string[] = []) {
    super(code, message, motivos);
    this.name = 'ReglaNegocioError';
  }
}
