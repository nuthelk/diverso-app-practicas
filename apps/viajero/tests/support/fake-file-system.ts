/**
 * Reemplazo de `expo-file-system` (módulo nativo) en Jest: solo la clase `File` con
 * `arrayBuffer()`, que es lo que usa la subida de la foto de perfil. Uso, en el archivo de test:
 *
 *   jest.mock('expo-file-system', () => require('<ruta>/support/fake-file-system'));
 */
export const fakeFileSystem = {
  /** Cada archivo leído, en orden. */
  reads: [] as string[],
  /** Lo que devuelve `arrayBuffer()`. */
  bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer as ArrayBuffer,
  /** Si no es null, `arrayBuffer()` lo lanza (el archivo ya no está en la caché…). */
  failure: null as unknown,
};

export class File {
  readonly uri: string;

  constructor(uri: string) {
    this.uri = uri;
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    fakeFileSystem.reads.push(this.uri);
    if (fakeFileSystem.failure !== null) throw fakeFileSystem.failure;
    return fakeFileSystem.bytes;
  }
}

/** Vuelve a los valores por defecto (llamar en `beforeEach`). */
export function resetFakeFileSystem() {
  fakeFileSystem.reads.length = 0;
  fakeFileSystem.failure = null;
}
