import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Alert,
  Image,
  ScrollView,
  ActivityIndicator,
  Platform,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from './lib/supabase';
import { fetchLoyaltyData, fetchStampDates } from './lib/loyalty';

const TABS = [
  { key: 'tarjeta', label: 'Mi Tarjeta', icon: 'card' },
  { key: 'recompensas', label: 'Recompensas', icon: 'gift' },
  { key: 'retos', label: 'Retos', icon: 'flag' },
  { key: 'novedades', label: 'Novedades', icon: 'newspaper' },
];

export default function App() {
  const [session, setSession] = useState(null);
  const [userNameInput, setUserNameInput] = useState('');
  const [profileName, setProfileName] = useState('');

  const [userId, setUserId] = useState(null);
  const [tab, setTab] = useState('tarjeta');
  const [loading, setLoading] = useState(false);

  const [loyalty, setLoyalty] = useState({
    totalStamps: 0,
    redeemedStamps: 0,
    availableStamps: 0,
    rewards: [],
    challenges: [],
    history: [],
  });
  const [stampDates, setStampDates] = useState([]);
  const [publications, setPublications] = useState([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewBody, setReviewBody] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // 1. Sesión
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) bootstrap(session.user.id);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) bootstrap(session.user.id);
    });

    return () => authListener.subscription.unsubscribe();
  }, []);

  // 2. Tiempo real: nuevos sellos o canjes
  useEffect(() => {
    if (!session) return;

    const channel = supabase
      .channel('cliente-tiempo-real')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'transactions' },
        (payload) => {
          if (payload.new.user_id === session.user.id) {
            refresh(payload.new.user_id);
            Alert.alert('¡Sello nuevo! 🍺', 'El negocio acaba de sumar tu visita.');
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'redemptions' },
        (payload) => {
          if (payload.new.user_id === session.user.id) refresh(payload.new.user_id);
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [session]);

  const bootstrap = async (id) => {
    setUserId(id);
    await refresh(id);
    const dates = await fetchStampDates(id);
    setStampDates(dates);
    await fetchPublications();
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', id)
      .single();
    if (profile?.full_name) setProfileName(profile.full_name);
  };

  const fetchPublications = async () => {
    const { data } = await supabase
      .from('publications')
      .select('*')
      .order('created_at', { ascending: false });
    setPublications(data || []);
  };

  const refresh = async (id) => {
    const uid = id || userId;
    if (!uid) return;
    setLoading(true);
    const data = await fetchLoyaltyData(uid);
    setLoyalty(data);
    setLoading(false);
  };

  // 3. Registro anónimo
  const handleRegister = async () => {
    if (!userNameInput || userNameInput.trim().length < 2) {
      return Alert.alert('Atención', 'Por favor, ingresa tu nombre.');
    }

    const { data, error } = await supabase.auth.signInAnonymously({
      options: { data: { full_name: userNameInput.trim() } },
    });

    if (error) {
      Alert.alert('Error de registro', error.message);
    } else if (data.user) {
      setProfileName(userNameInput.trim());
      Alert.alert('¡Bienvenido! 🍻', 'Tu tarjeta de fidelización está lista.');
    }
  };

  // 4. Cerrar sesión (funciona en web y móvil)
  const handleLogout = () => {
    const doLogout = async () => {
      await supabase.auth.signOut();
      setUserId(null);
      setLoyalty({ totalStamps: 0, redeemedStamps: 0, availableStamps: 0, rewards: [], challenges: [], history: [] });
      setStampDates([]);
      setPublications([]);
      setProfileName('');
    };

    if (Platform.OS === 'web') {
      if (window.confirm('¿Cerrar sesión? Perderás tu QR y tus puntos.')) {
        doLogout();
      }
    } else {
      Alert.alert(
        'Atención',
        'Si cierras sesión perderás tu QR y tus puntos. ¿Estás seguro?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Cerrar sesión', style: 'destructive', onPress: doLogout },
        ]
      );
    }
  };

  // 5. Canjear recompensa
  const handleRedeem = async (reward) => {
    if (loyalty.availableStamps < reward.required_stamps) {
      return Alert.alert(
        'Faltan sellos',
        `Necesitas ${reward.required_stamps} sellos para "${reward.name}". Tienes ${loyalty.availableStamps}.`
      );
    }

    const { error } = await supabase.from('redemptions').insert({
      user_id: userId,
      business_id: reward.business_id || null,
      reward_id: reward.id,
      stamps_used: reward.required_stamps,
    });

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      Alert.alert('¡Canje registrado! 🎉', `Muestra este aviso al personal del bar para reclamar "${reward.name}".`);
      refresh(userId);
    }
  };

  // 6. Enviar reseña
  const submitReview = async () => {
    if (!reviewBody.trim()) return Alert.alert('Atención', 'Escribe tu comentario.');
    setSubmittingReview(true);
    const { data: businessData } = await supabase.from('businesses').select('id').limit(1).single();
    const { error } = await supabase.from('comments').insert({
      user_id: userId,
      business_id: businessData?.id || null,
      rating: reviewRating,
      body: reviewBody.trim(),
    });
    setSubmittingReview(false);
    if (error) Alert.alert('Error', error.message);
    else {
      Alert.alert('¡Gracias! ⭐', 'Tu reseña fue publicada.');
      setReviewBody('');
      setReviewRating(5);
    }
  };

  // --- VISTA: REGISTRO ---
  if (!session) {
    return (
      <View style={styles.containerLogin}>
        <Text style={styles.title}>Locos por las Polas</Text>
        <Text style={styles.subtitle}>Ingresa tu nombre para empezar a sumar puntos</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej: Juan Pérez"
          placeholderTextColor="#888"
          value={userNameInput}
          onChangeText={setUserNameInput}
        />
        <TouchableOpacity style={styles.buttonGreen} onPress={handleRegister}>
          <Text style={styles.buttonText}>Crear mi Tarjeta</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.shell}>
      <View style={styles.tabBar}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tab, tab === t.key && styles.tabActive]}
            onPress={() => setTab(t.key)}
          >
            <Ionicons name={t.icon} size={22} color={tab === t.key ? '#2e7d32' : '#888'} />
            <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2e7d32" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          {tab === 'tarjeta' && (
            <TarjetaView
              profileName={profileName}
              userId={userId}
              loyalty={loyalty}
              onLogout={handleLogout}
            />
          )}
          {tab === 'recompensas' && (
            <RecompensasView loyalty={loyalty} onRedeem={handleRedeem} />
          )}
          {tab === 'retos' && (
            <RetosView challenges={loyalty.challenges} stampDates={stampDates} />
          )}
          {tab === 'novedades' && (
            <NovedadesView
              userId={userId}
              publications={publications}
              reviewRating={reviewRating}
              setReviewRating={setReviewRating}
              reviewBody={reviewBody}
              setReviewBody={setReviewBody}
              onSubmitReview={submitReview}
              submittingReview={submittingReview}
            />
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ============================================================
// Vista: Mi Tarjeta (QR + sellos + historial)
// ============================================================
function TarjetaView({ profileName, userId, loyalty, onLogout }) {
  const [settingsVisible, setSettingsVisible] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>¡Hola, {profileName || 'Cervecero'}!</Text>
      <Text style={styles.subtitle}>Muestra este código para sumar tu sello</Text>

      <View style={styles.stampRow}>
        <View style={styles.stampContainer}>
          <Text style={styles.stampText}>Sellos: {loyalty.totalStamps}</Text>
        </View>
        {loyalty.redeemedStamps > 0 && (
          <View style={[styles.stampContainer, { backgroundColor: '#424242' }]}>
            <Text style={styles.stampText}>Canjeados: {loyalty.redeemedStamps}</Text>
          </View>
        )}
      </View>

      <View style={styles.qrContainer}>
        {userId ? (
          <Image
            source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${userId}` }}
            style={{ width: 250, height: 250 }}
          />
        ) : (
          <Text style={{ color: 'black' }}>Cargando QR...</Text>
        )}
      </View>

      <Text style={styles.idText}>ID: {userId ? userId.substring(0, 8) + '...' : 'Cargando...'}</Text>

      <View style={styles.historySection}>
        <Text style={styles.historyTitle}>Tus Sellos Recientes</Text>
        {loyalty.history.length === 0 ? (
          <Text style={styles.noHistory}>Aún no tienes sellos. ¡Anímate a visitar Locos por las Polas!</Text>
        ) : (
          loyalty.history.map((item) => (
            <View key={item.id} style={styles.historyCard}>
              <View>
                <Text style={styles.historyBusiness}>{item.businesses?.name || 'Bar Desconocido'}</Text>
                <Text style={styles.historyDate}>
                  {new Date(item.created_at).toLocaleDateString()} -{' '}
                  {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <Text style={styles.historyStamp}>+1 🍺</Text>
            </View>
          ))
        )}
      </View>

      <TouchableOpacity style={styles.settingsButton} onPress={() => setSettingsVisible(true)}>
        <Ionicons name="settings-outline" size={18} color="#888" />
        <Text style={styles.settingsText}>Opciones de cuenta</Text>
      </TouchableOpacity>

      <Modal visible={settingsVisible} transparent animationType="fade" onRequestClose={() => setSettingsVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Opciones de cuenta</Text>
            <Text style={styles.modalBody}>
              Tu tarjeta está vinculada a este dispositivo. Si borras los datos del navegador o cierras sesión, perderás tus puntos.
            </Text>
            <TouchableOpacity style={styles.modalLogout} onPress={onLogout}>
              <Text style={styles.modalLogoutText}>Cerrar Sesión</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancel} onPress={() => setSettingsVisible(false)}>
              <Text style={styles.modalCancelText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ============================================================
// Vista: Recompensas
// ============================================================
function RecompensasView({ loyalty, onRedeem }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recompensas</Text>
      <Text style={styles.subtitle}>Sellos disponibles: {loyalty.availableStamps}</Text>

      {loyalty.rewards.length === 0 ? (
        <Text style={styles.noHistory}>Aún no hay recompensas configuradas.</Text>
      ) : (
        loyalty.rewards.map((reward) => {
          const progress = Math.min(1, loyalty.availableStamps / reward.required_stamps);
          const unlocked = loyalty.availableStamps >= reward.required_stamps;
          return (
            <View key={reward.id} style={styles.rewardCard}>
              <View style={styles.rewardHeader}>
                <Text style={styles.rewardName}>{reward.name}</Text>
                <Text style={[styles.rewardPoints, unlocked && { color: '#2e7d32' }]}>
                  {reward.required_stamps} sellos
                </Text>
              </View>
              {reward.description ? <Text style={styles.rewardDesc}>{reward.description}</Text> : null}

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${progress * 100}%` },
                    unlocked && { backgroundColor: '#2e7d32' },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {loyalty.availableStamps}/{reward.required_stamps}
              </Text>

              <TouchableOpacity
                style={[styles.redeemButton, !unlocked && styles.redeemDisabled]}
                disabled={!unlocked}
                onPress={() => onRedeem(reward)}
              >
                <Text style={styles.buttonText}>{unlocked ? 'Canjear' : 'Bloqueado'}</Text>
              </TouchableOpacity>
            </View>
          );
        })
      )}
    </View>
  );
}

// ============================================================
// Vista: Retos
// ============================================================
function RetosView({ challenges, stampDates }) {
  const countInRange = (start, end) => {
    return stampDates.filter((d) => {
      const t = new Date(d).getTime();
      if (start && t < new Date(start).getTime()) return false;
      if (end && t > new Date(end).getTime()) return false;
      return true;
    }).length;
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Retos</Text>
      <Text style={styles.subtitle}>Cumple retos y gana premios</Text>

      {challenges.length === 0 ? (
        <Text style={styles.noHistory}>No hay retos activos por ahora.</Text>
      ) : (
        challenges.map((challenge) => {
          const progress = countInRange(challenge.starts_at, challenge.ends_at);
          const pct = Math.min(1, progress / challenge.required_stamps);
          const done = progress >= challenge.required_stamps;
          return (
            <View key={challenge.id} style={styles.challengeCard}>
              <View style={styles.rewardHeader}>
                <Text style={styles.rewardName}>{challenge.title}</Text>
                <Text style={[styles.rewardPoints, done && { color: '#2e7d32' }]}>
                  {progress}/{challenge.required_stamps}
                </Text>
              </View>
              {challenge.description ? <Text style={styles.rewardDesc}>{challenge.description}</Text> : null}

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${pct * 100}%` },
                    done && { backgroundColor: '#2e7d32' },
                  ]}
                />
              </View>

              {done ? (
                <Text style={styles.challengeDone}>¡Reto completado! 🎉</Text>
              ) : (
                <Text style={styles.progressText}>
                  Te faltan {challenge.required_stamps - progress} sellos
                </Text>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}

// ============================================================
// Vista: Novedades (publicaciones + reseña)
// ============================================================
function NovedadesView({ userId, publications, reviewRating, setReviewRating, reviewBody, setReviewBody, onSubmitReview, submittingReview }) {
  const mine = publications.filter((p) => p.recipient_id === null || p.recipient_id === userId);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Novedades</Text>
      <Text style={styles.subtitle}>Mensajes del bar y tu reseña</Text>

      <View style={styles.reviewCard}>
        <Text style={styles.historyTitle}>¿Cómo te fue? Déjanos tu reseña</Text>
        <View style={styles.starRow}>
          {[1, 2, 3, 4, 5].map((n) => (
            <TouchableOpacity key={n} onPress={() => setReviewRating(n)}>
              <Ionicons name={n <= reviewRating ? 'star' : 'star-outline'} size={34} color="#ffc107" />
            </TouchableOpacity>
          ))}
        </View>
        <TextInput
          style={styles.reviewInput}
          placeholder="Cuéntanos tu experiencia..."
          placeholderTextColor="#888"
          multiline
          value={reviewBody}
          onChangeText={setReviewBody}
        />
        <TouchableOpacity style={styles.buttonGreen} onPress={onSubmitReview} disabled={submittingReview}>
          <Text style={styles.buttonText}>{submittingReview ? 'Enviando...' : 'Publicar reseña'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.historySection}>
        <Text style={styles.historyTitle}>Mensajes del bar</Text>
        {mine.length === 0 ? (
          <Text style={styles.noHistory}>No hay novedades por ahora.</Text>
        ) : (
          mine.map((p) => (
            <View key={p.id} style={styles.pubCard}>
              <Text style={styles.pubTitle}>{p.title}</Text>
              {p.body ? <Text style={styles.pubBody}>{p.body}</Text> : null}
              <Text style={styles.pubDate}>{new Date(p.created_at).toLocaleDateString()}</Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

// ============================================================
// Estilos
// ============================================================
const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: '#121212' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#121212' },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1e1e1e',
    paddingTop: 40,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#2e7d32' },
  tabLabel: { color: '#888', fontSize: 12, marginTop: 3 },
  tabLabelActive: { color: '#2e7d32', fontWeight: 'bold' },

  containerLogin: { flex: 1, backgroundColor: '#121212', alignItems: 'center', justifyContent: 'center', padding: 20 },
  input: { width: '100%', backgroundColor: '#1e1e1e', color: '#ffffff', padding: 15, borderRadius: 10, marginBottom: 15, fontSize: 18, textAlign: 'center' },

  scrollContainer: { flexGrow: 1, backgroundColor: '#121212' },
  container: { flex: 1, backgroundColor: '#121212', alignItems: 'center', padding: 20, paddingTop: 30 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#ffffff', marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 15, color: '#aaaaaa', marginBottom: 20, textAlign: 'center' },

  stampRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  stampContainer: { backgroundColor: '#2e7d32', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 20 },
  stampText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },
  qrContainer: { padding: 20, backgroundColor: 'white', borderRadius: 20, marginBottom: 10, minHeight: 290, minWidth: 290, justifyContent: 'center', alignItems: 'center' },
  idText: { color: '#aaaaaa', fontSize: 14, marginBottom: 20 },

  buttonGreen: { backgroundColor: '#2e7d32', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 10, width: '100%', alignItems: 'center' },
  buttonRed: { backgroundColor: '#d32f2f', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 10, width: '100%', alignItems: 'center', marginBottom: 30 },
  buttonText: { color: '#ffffff', fontSize: 18, fontWeight: 'bold' },

  historySection: { width: '100%', marginTop: 10, marginBottom: 40 },
  historyTitle: { color: '#ffffff', fontSize: 20, fontWeight: 'bold', marginBottom: 15 },
  noHistory: { color: '#888', fontSize: 14, fontStyle: 'italic', textAlign: 'center', marginTop: 10 },
  historyCard: { backgroundColor: '#1e1e1e', padding: 15, borderRadius: 10, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderLeftWidth: 4, borderLeftColor: '#2e7d32' },
  historyBusiness: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },
  historyDate: { color: '#aaaaaa', fontSize: 12, marginTop: 5 },
  historyStamp: { color: '#2e7d32', fontSize: 18, fontWeight: 'bold' },

  rewardCard: { width: '100%', backgroundColor: '#1e1e1e', borderRadius: 15, padding: 20, marginBottom: 15 },
  rewardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  rewardName: { color: '#ffffff', fontSize: 18, fontWeight: 'bold' },
  rewardPoints: { color: '#ffa726', fontSize: 14, fontWeight: 'bold' },
  rewardDesc: { color: '#aaaaaa', fontSize: 13, marginBottom: 12 },
  progressTrack: { width: '100%', height: 10, backgroundColor: '#333', borderRadius: 5, overflow: 'hidden', marginBottom: 6 },
  progressFill: { height: '100%', backgroundColor: '#ffa726', borderRadius: 5 },
  progressText: { color: '#888', fontSize: 12, marginBottom: 12 },
  redeemButton: { backgroundColor: '#2e7d32', paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  redeemDisabled: { backgroundColor: '#444' },

  challengeCard: { width: '100%', backgroundColor: '#1e1e1e', borderRadius: 15, padding: 20, marginBottom: 15 },
  challengeDone: { color: '#2e7d32', fontSize: 14, fontWeight: 'bold', marginTop: 4 },

  reviewCard: { width: '100%', backgroundColor: '#1e1e1e', borderRadius: 15, padding: 20, marginBottom: 20 },
  starRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: 15 },
  reviewInput: { width: '100%', backgroundColor: '#121212', color: '#fff', borderWidth: 1, borderColor: '#333', borderRadius: 10, padding: 12, minHeight: 80, textAlignVertical: 'top', fontSize: 15, marginBottom: 12 },
  pubCard: { width: '100%', backgroundColor: '#1e1e1e', borderRadius: 12, padding: 15, marginBottom: 10, borderLeftWidth: 4, borderLeftColor: '#ab47bc' },
  pubTitle: { color: '#ffffff', fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  pubBody: { color: '#cccccc', fontSize: 14, marginBottom: 6 },
  pubDate: { color: '#888', fontSize: 11 },

  settingsButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, marginTop: 10 },
  settingsText: { color: '#888', fontSize: 14, marginLeft: 6 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 30 },
  modalCard: { width: '100%', backgroundColor: '#1e1e1e', borderRadius: 20, padding: 24 },
  modalTitle: { color: '#ffffff', fontSize: 20, fontWeight: 'bold', marginBottom: 12, textAlign: 'center' },
  modalBody: { color: '#aaaaaa', fontSize: 14, lineHeight: 20, marginBottom: 20, textAlign: 'center' },
  modalLogout: { backgroundColor: '#d32f2f', paddingVertical: 13, borderRadius: 10, alignItems: 'center', marginBottom: 10 },
  modalLogoutText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },
  modalCancel: { paddingVertical: 12, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#444' },
  modalCancelText: { color: '#cccccc', fontSize: 16 },
});
