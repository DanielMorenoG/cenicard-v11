import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, ScrollView, Text,
  TouchableOpacity, View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import styles from '../css/Notificaciones';

type Notificacion = {
  id: number;
  tipo: string;
  titulo: string;
  descripcion: string | null;
  leida: boolean;
  icono: string | null;
  created_at: string;
};

const tiempoRelativo = (fecha: string) => {
  const diff = Date.now() - new Date(fecha).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'Ahora';
  if (mins < 60) return `${mins} min`;
  const horas = Math.floor(mins / 60);
  if (horas < 24) return `${horas}h`;
  const dias = Math.floor(horas / 24);
  return `${dias}d`;
};

const iconoDefault = (tipo: string): any => {
  const map: Record<string, string> = {
    prestamo_aceptado:   'checkmark-circle-outline',
    prestamo_rechazado:  'close-circle-outline',
    prestamo_devolucion: 'return-down-back-outline',
    carne_bloqueado:     'warning-outline',
    carne_activado:      'shield-checkmark-outline',
    perfil_actualizado:  'person-circle-outline',
    mensaje_nuevo:       'chatbubble-outline',
    registro_exitoso:    'person-add-outline',
    carne_por_vencer:    'time-outline',
  };
  return (map[tipo] ?? 'notifications-outline') as any;
};

const colorPorTipo = (tipo: string): string => {
  if (tipo.includes('rechazado') || tipo.includes('bloqueado')) return '#E53935';
  if (tipo.includes('vencer'))                                   return '#F57F17';
  return '#2E7D32';
};

// ── Tarjeta animada tipo burbuja ─────────────────────────────────────────────
const NotifCard = ({
  n,
  onMarcarLeida,
}: {
  n: Notificacion;
  onMarcarLeida: (id: number) => void;
}) => {
  const [expandida, setExpandida] = useState(false);
  const anim     = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const color    = colorPorTipo(n.tipo);

  const toggleExpand = () => {
    // Marcar leída solo al CERRAR (cuando ya estaba expandida y el usuario ya la leyó)
    // No al abrir — así no salta a "Anteriores" antes de que el usuario la lea
    if (expandida && !n.leida) onMarcarLeida(n.id);

    // Pequeño "pop" al tocar
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.97, duration: 80, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1,    duration: 120, useNativeDriver: true }),
    ]).start();

    const toValue = expandida ? 0 : 1;
    Animated.spring(anim, {
      toValue,
      useNativeDriver: false,
      friction: 7,
      tension: 60,
    }).start();
    setExpandida(!expandida);
  };

  const maxHeight = anim.interpolate({
    inputRange:  [0, 1],
    outputRange: [0, 120],
  });
  const opacity = anim.interpolate({
    inputRange:  [0, 1],
    outputRange: [0, 1],
  });

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={[
          styles.card,
          !n.leida && { borderLeftWidth: 3, borderLeftColor: color },
          expandida && {
            shadowOpacity: 0.12,
            shadowRadius: 8,
            elevation: 5,
          },
        ]}
        onPress={toggleExpand}
        activeOpacity={0.9}
      >
        {/* Icono */}
        <View style={[styles.iconWrapper, { backgroundColor: color + '18' }]}>
          <Ionicons
            name={n.icono as any ?? iconoDefault(n.tipo)}
            size={22}
            color={color}
          />
        </View>

        {/* Cuerpo */}
        <View style={styles.cardBody}>
          <View style={styles.cardHeader}>
            <Text
              style={[
                styles.cardTitulo,
                !n.leida && { fontWeight: '800', color: '#111' },
              ]}
              numberOfLines={expandida ? undefined : 1}
            >
              {n.titulo}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {!n.leida && (
                <View style={{
                  width: 8, height: 8, borderRadius: 4,
                  backgroundColor: color,
                }} />
              )}
              <Text style={styles.cardHora}>{tiempoRelativo(n.created_at)}</Text>
            </View>
          </View>

          {/* Descripción animada */}
          {n.descripcion ? (
            <Animated.View style={{ maxHeight, opacity, overflow: 'hidden' }}>
              <View style={{
                marginTop: 8,
                padding: 10,
                backgroundColor: color + '0D',
                borderRadius: 10,
                borderLeftWidth: 2,
                borderLeftColor: color + '66',
              }}>
                <Text style={[styles.cardDesc, { color: '#333' }]}>
                  {n.descripcion}
                </Text>
              </View>
            </Animated.View>
          ) : null}

          {/* Hint "toca para ver" */}
          {n.descripcion && !expandida && (
            <Text style={{ fontSize: 10, color: '#bbb', marginTop: 3 }}>
              Toca para ver más ↓
            </Text>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

// ── Pantalla principal ────────────────────────────────────────────────────────
const Notificaciones = () => {
  const { usuario } = useAuth();
  const [notifs,   setNotifs]   = useState<Notificacion[]>([]);
  const [cargando, setCargando] = useState(true);

  const cargarNotifs = async () => {
    if (!usuario) return;
    const { data } = await supabase
      .from('notificaciones')
      .select('*')
      .eq('usuario_id', usuario.id)
      .order('created_at', { ascending: false })
      .limit(50);
    setNotifs(data ?? []);
    setCargando(false);
  };

  const marcarLeida = async (id: number) => {
    await supabase.from('notificaciones').update({ leida: true }).eq('id', id);
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, leida: true } : n));
  };

  const marcarTodasLeidas = async () => {
    if (!usuario) return;
    await supabase.from('notificaciones')
      .update({ leida: true })
      .eq('usuario_id', usuario.id)
      .eq('leida', false);
    setNotifs(prev => prev.map(n => ({ ...n, leida: true })));
  };

  useEffect(() => {
    cargarNotifs();
    if (!usuario) return;
    const uid = usuario.id;
    const channel = supabase
      .channel('notifs-page-' + uid + '-' + Date.now())
      .on(
        'postgres_changes' as any,
        { event: '*', schema: 'public', table: 'notificaciones' },
        (payload: any) => {
          const row = payload.new ?? payload.old;
          if (row?.usuario_id !== uid) return;
          if (payload.eventType === 'INSERT') {
            setNotifs(prev => [payload.new as Notificacion, ...prev]);
          } else {
            cargarNotifs();
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [usuario?.id]);

  const noLeidas = notifs.filter(n => !n.leida);
  const leidas   = notifs.filter(n =>  n.leida);

  if (cargando) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4F4F4' }}>
        <ActivityIndicator color="#2E7D32" size="large" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Text style={styles.pageTitle}>Notificaciones</Text>
        {noLeidas.length > 0 && (
          <TouchableOpacity onPress={marcarTodasLeidas} style={{
            backgroundColor: '#E8F5E9',
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 20,
          }}>
            <Text style={{ color: '#2E7D32', fontSize: 12, fontWeight: '700' }}>
              ✓ Todas leídas
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Vacío */}
      {notifs.length === 0 && (
        <View style={styles.emptyRow}>
          <Ionicons name="notifications-off-outline" size={40} color="#CCC" />
          <Text style={styles.emptyText}>No tienes notificaciones</Text>
        </View>
      )}

      {/* No leídas */}
      {noLeidas.length > 0 && (
        <>
          <Text style={styles.seccionLabel}>NUEVAS ({noLeidas.length})</Text>
          {noLeidas.map(n => (
            <NotifCard key={n.id} n={n} onMarcarLeida={marcarLeida} />
          ))}
        </>
      )}

      {/* Leídas */}
      {leidas.length > 0 && (
        <>
          <Text style={[styles.seccionLabel, { marginTop: 16 }]}>ANTERIORES</Text>
          {leidas.map(n => (
            <NotifCard key={n.id} n={n} onMarcarLeida={marcarLeida} />
          ))}
        </>
      )}
    </ScrollView>
  );
};

export default Notificaciones;