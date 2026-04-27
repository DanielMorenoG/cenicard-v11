import React, { useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Dimensions, Image,
  Linking, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { supabase } from '../lib/supabase';
import styles from '../css/RecuperarPassword';

const { width } = Dimensions.get('window');

const RecuperarPassword = ({ navigation }: any) => {
  const [paso,    setPaso]    = useState<'correo' | 'codigo'>('correo');
  const [correo,  setCorreo]  = useState('');
  const [cargando,setCargando]= useState(false);
  const [digitos, setDigitos] = useState(['','','','','','']);

  const refs = [
    useRef<TextInput>(null), useRef<TextInput>(null),
    useRef<TextInput>(null), useRef<TextInput>(null),
    useRef<TextInput>(null), useRef<TextInput>(null),
  ];

  // ── PASO 1: enviar OTP ────────────────────────────────────────
  const handleEnviarCodigo = async () => {
    if (!correo.trim()) {
      Alert.alert('Campo requerido', 'Ingresa tu correo electrónico.');
      return;
    }
    setCargando(true);
    try {
      const { data } = await supabase
        .from('usuarios')
        .select('correo')
        .eq('correo', correo.trim().toLowerCase())
        .maybeSingle();

      if (!data) {
        Alert.alert('Correo no encontrado', 'No existe una cuenta con ese correo.');
        return;
      }

      const { error } = await supabase.auth.signInWithOtp({
        email: correo.trim().toLowerCase(),
        options: { shouldCreateUser: false },
      });

      if (error) {
        Alert.alert('Error', 'No se pudo enviar el código. Intenta de nuevo.');
        return;
      }

      setPaso('codigo');
    } catch {
      Alert.alert('Error', 'Ocurrió un error inesperado.');
    } finally {
      setCargando(false);
    }
  };

  // ── PASO 2: verificar OTP ────────────────────────────────────
  const handleVerificarCodigo = async () => {
    const codigo = digitos.join('');
    if (codigo.length < 6) {
      Alert.alert('Código incompleto', 'Ingresa los 6 dígitos del código.');
      return;
    }
    setCargando(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: correo.trim().toLowerCase(),
        token: codigo,
        type: 'email',
      });

      if (error) {
        Alert.alert(
          'Código inválido',
          'El código es incorrecto o ya expiró.\nSolicita uno nuevo.',
          [
            { text: 'Reenviar', onPress: () => { setDigitos(['','','','','','']); setPaso('correo'); } },
            { text: 'Cerrar', style: 'cancel' },
          ]
        );
        return;
      }

      navigation.navigate('NuevaPassword');
    } catch {
      Alert.alert('Error', 'Ocurrió un error inesperado.');
    } finally {
      setCargando(false);
    }
  };

  const handleDigito = (valor: string, idx: number) => {
    const d = [...digitos];
    d[idx] = valor.replace(/[^0-9]/g, '').slice(-1);
    setDigitos(d);
    if (valor && idx < 5) refs[idx + 1].current?.focus();
  };

  const handleBorrar = (idx: number) => {
    if (!digitos[idx] && idx > 0) {
      const d = [...digitos];
      d[idx - 1] = '';
      setDigitos(d);
      refs[idx - 1].current?.focus();
    }
  };

  return (
    <View style={styles.fondoinicial}>
      <View style={styles.containerfondo}>
        <Image style={styles.chicaimg} source={require('../Img/chica_logins.png')} />
        <Image style={styles.logoimg}  source={require('../Img/logo_sena.png')} />
      </View>

      <View style={styles.LoginContainer}>
        {paso === 'correo' ? (
          <>
            <Text style={styles.title}>Recuperar{'\n'}contraseña</Text>
            <Text style={styles.subtitle}>
              No te preocupes,{'\n'}¡eso le pasa hasta a los mejores!
            </Text>
            <Text style={styles.subtitle2}>
              Te enviaremos un código de 6 dígitos{'\n'}a tu correo electrónico.
            </Text>

            <Text style={styles.inputLabel}>Correo electrónico</Text>
            <TextInput
              style={styles.input}
              placeholder="Ingresa tu correo electrónico"
              placeholderTextColor="#8B9F8F"
              keyboardType="email-address"
              autoCapitalize="none"
              value={correo}
              onChangeText={setCorreo}
              editable={!cargando}
            />

            <TouchableOpacity
              style={[styles.button, cargando && { opacity: 0.7 }]}
              onPress={handleEnviarCodigo}
              disabled={cargando}
            >
              {cargando
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.buttonText}>ENVIAR CÓDIGO</Text>
              }
            </TouchableOpacity>

            <TouchableOpacity style={{ marginTop: 16 }} onPress={() => navigation.navigate('Login')}>
              <Text style={{ textAlign: 'center', color: '#888', fontSize: width * 0.034 }}>
                Volver al login
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.title}>Código{'\n'}enviado</Text>
            <Text style={styles.subtitle}>Revisa tu bandeja de entrada</Text>
            <Text style={styles.subtitle2}>
              Ingresa el código de 6 dígitos{'\n'}que enviamos a{'\n'}
              <Text style={{ color: '#007832', fontWeight: 'bold' }}>{correo}</Text>
            </Text>

            {/* Cajas OTP */}
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 20 }}>
              {digitos.map((d, i) => (
                <TextInput
                  key={i}
                  ref={refs[i]}
                  value={d}
                  onChangeText={v => handleDigito(v, i)}
                  onKeyPress={({ nativeEvent }) => {
                    if (nativeEvent.key === 'Backspace') handleBorrar(i);
                  }}
                  keyboardType="number-pad"
                  maxLength={1}
                  style={{
                    width: width * 0.12,
                    height: width * 0.14,
                    borderRadius: 12,
                    backgroundColor: '#c8e6c99a',
                    textAlign: 'center',
                    fontSize: width * 0.065,
                    fontWeight: '800',
                    color: '#1A1A1A',
                    borderWidth: d ? 2 : 1,
                    borderColor: d ? '#007832' : '#ccc',
                  }}
                />
              ))}
            </View>

            {/* Aviso si llega como link */}
            <View style={{
              backgroundColor: '#fff8e1',
              borderRadius: 10,
              padding: 12,
              marginBottom: 16,
              borderLeftWidth: 3,
              borderLeftColor: '#F57F17',
            }}>
              <Text style={{ fontSize: width * 0.031, color: '#6D4C00', lineHeight: 18 }}>
                💡 Si recibiste un enlace en vez de un código, abre el enlace, y usa los últimos 6 dígitos que aparecen después de "token=" en la URL.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.button, cargando && { opacity: 0.7 }]}
              onPress={handleVerificarCodigo}
              disabled={cargando}
            >
              {cargando
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.buttonText}>VERIFICAR</Text>
              }
            </TouchableOpacity>

            <TouchableOpacity
              style={{ marginTop: 14 }}
              onPress={() => { setDigitos(['','','','','','']); setPaso('correo'); }}
            >
              <Text style={{ textAlign: 'center', color: '#888', fontSize: width * 0.034 }}>
                ¿No recibiste nada? Reenviar
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
};

export default RecuperarPassword;