import * as ImageManipulator from 'expo-image-manipulator';

const FOTO_WIDTH  = 400;
const FOTO_HEIGHT = 533; // ratio 3:4

/**
 * Procesa la imagen (resize + JPEG comprimido) y devuelve
 * un string "data:image/jpeg;base64,..." listo para guardar
 * directamente en la columna foto_url de la tabla usuarios.
 *
 * SIN Supabase Storage → SIN atob → SIN blob → SIN errores.
 * La foto viaja directo a Postgres y se muestra desde ahí en el carné.
 */
export const uploadFoto = async (
  uri: string,
  _userId: string // se mantiene para no romper llamadas existentes
): Promise<string | null> => {
  try {
    const procesada = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: FOTO_WIDTH, height: FOTO_HEIGHT } }],
      {
        compress: 0.75,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      }
    );

    if (!procesada.base64) {
      console.error('uploadFoto: no se obtuvo base64');
      return null;
    }

    return `data:image/jpeg;base64,${procesada.base64}`;
  } catch (e) {
    console.error('uploadFoto excepcion:', e);
    return null;
  }
};