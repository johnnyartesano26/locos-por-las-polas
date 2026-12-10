import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Alert, TextInput, Modal, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://hvoonrlxhrtoivrwzapi.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_zAtO-SahhQBTdsiLsKirUg_9xR_spHe';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const ADMIN_MENU = [
  { id: '1', title: 'Clientes', icon: 'people', color: '#7cb342' },
  { id: '2', title: 'Estadísticas', icon: 'trending-up', color: '#42a5f5' },
  { id: '3', title: 'Publicaciones', icon: 'megaphone', color: '#ab47bc' },
  { id: '4', title: 'Comentarios', icon: 'chatbubble-ellipses', color: '#26c6da' },
  { id: '5', title: 'Fidelidad', icon: 'pricetag', color: '#ffa726' },
  { id: '6', title: 'Negocios', icon: 'storefront', color: '#78909c' },
  { id: '7', title: 'Directorio', icon: 'business', color: '#5c6bc0' },
  { id: '8', title: 'Referido', icon: 'heart', color: '#ec407a' },
  { id: '9', title: 'Suscripción', icon: 'sync', color: '#7e57c2' },
  { id: '10', title: 'Retos', icon: 'flag', color: '#ef5350' },
];

const EMPLOYEE_MENU = [ADMIN_MENU[0], ADMIN_MENU[5]];

const shortName = (name) => {
  if (!name) return '?';
  const first = name.trim().split(/\s+/)[0];
  return first.length > 9 ? first.slice(0, 8) + '…' : first;
};

const formatDate = (iso) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const formatTime = (iso) => {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const StarRating = ({ rating }) => (
  <View style={{ flexDirection: 'row' }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Ionicons key={n} name={n <= rating ? 'star' : 'star-outline'} size={16} color="#ffc107" />
    ))}
  </View>
);

const CustomBarChart = ({ data, color, labels, horizontal = false }) => {
  if (!data.length) return <Text style={styles.emptyText}>Sin datos.</Text>;
  const maxVal = Math.max(...data, 1);
  if (horizontal) {
    return (
      <View style={{ marginTop: 10 }}>
        {data.map((val, index) => (
          <View key={index} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
            <Text style={{ width: 90, fontSize: 12, color: '#555' }} numberOfLines={1}>{labels[index]}</Text>
            <View style={{ flex: 1, height: 16, backgroundColor: '#eee', borderRadius: 8, overflow: 'hidden' }}>
              <View style={{ width: `${(val / maxVal) * 100}%`, height: '100%', backgroundColor: color, borderRadius: 8 }} />
            </View>
            <Text style={{ width: 30, textAlign: 'right', fontSize: 12, fontWeight: 'bold', color: '#333' }}>{val}</Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.barChartContainer}>
      {data.map((val, index) => (
        <View key={index} style={styles.barColumn}>
          <Text style={styles.barValue}>{val}</Text>
          <View style={[styles.bar, { height: (val / maxVal) * 100, backgroundColor: color }]} />
          <Text style={styles.barLabel} numberOfLines={1}>{labels[index]}</Text>
        </View>
      ))}
    </View>
  );
};

export default function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  const [currentScreen, setCurrentScreen] = useState('dashboard');
  const [userRole, setUserRole] = useState('admin');

  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  const [selectedClientId, setSelectedClientId] = useState(null);
  const [clientStamps, setClientStamps] = useState(0);
  const [clientHistory, setClientHistory] = useState([]);

  // Clientes
  const [clientsList, setClientsList] = useState([]);
  const [businessesList, setBusinessesList] = useState([]);

  // Fidelidad y Retos
  const [rewardsList, setRewardsList] = useState([]);
  const [challengesList, setChallengesList] = useState([]);
  const [rewardName, setRewardName] = useState('');
  const [rewardStamps, setRewardStamps] = useState('');
  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengeStamps, setChallengeStamps] = useState('');
  const [challengeDesc, setChallengeDesc] = useState('');

  // Publicaciones
  const [publicationsList, setPublicationsList] = useState([]);
  const [pubTitle, setPubTitle] = useState('');
  const [pubBody, setPubBody] = useState('');
  const [pubAudience, setPubAudience] = useState('todos'); // 'todos' | 'uno'
  const [pubRecipient, setPubRecipient] = useState(null);
  const [recipientPicker, setRecipientPicker] = useState(false);

  // Comentarios
  const [commentsList, setCommentsList] = useState([]);

  // Negocios
  const [businessName, setBusinessName] = useState('');
  const [myBusinessId, setMyBusinessId] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => authListener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    supabase
      .from('profiles')
      .select('business_id')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => setMyBusinessId(data?.business_id || null));
  }, [session]);

  const handleAuth = async () => {
    if (!email || !password) return Alert.alert('Error', 'Llena todos los campos');
    if (isRegistering) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { role: 'business' } },
      });
      if (error) Alert.alert('Error', error.message);
      else {
        Alert.alert('Registro exitoso', 'Tu cuenta fue creada. Pide al administrador que te dé acceso.');
        setIsRegistering(false);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) Alert.alert('Error', 'Credenciales incorrectas');
    }
  };

  const handleLogout = async () => { await supabase.auth.signOut(); setCurrentScreen('dashboard'); };

  const getBusinessId = async () => {
    const { data } = await supabase.from('businesses').select('id').limit(1).single();
    return data?.id || null;
  };

  // ---- CLIENTES (con empleado que dio los puntos) ----
  const fetchClients = async () => {
    const [{ data: profiles, error }, { data: txs }, { data: businesses }, { data: allProfiles }] = await Promise.all([
      supabase.from('profiles').select('id, full_name, email, role, approved, business_id'),
      supabase.from('transactions').select('user_id, performed_by, business_id'),
      supabase.from('businesses').select('id, name'),
      supabase.from('profiles').select('id, full_name, email'),
    ]);

    if (error) { Alert.alert('Clientes', error.message); return; }

    const bizName = {};
    (businesses || []).forEach((b) => { bizName[b.id] = b.name; });
    const nameOf = {};
    (allProfiles || []).forEach((p) => { nameOf[p.id] = p.full_name || p.email || p.id.substring(0, 8); });

    const map = {};
    const bizCount = {};
    (txs || []).forEach((tx) => {
      if (!map[tx.user_id]) map[tx.user_id] = { count: 0, businesses: {}, performers: {} };
      map[tx.user_id].count += 1;
      if (tx.business_id) {
        map[tx.user_id].businesses[tx.business_id] = true;
        bizCount[tx.business_id] = (bizCount[tx.business_id] || 0) + 1;
      }
      if (tx.performed_by) map[tx.user_id].performers[tx.performed_by] = true;
    });

    const clients = (profiles || [])
      .filter((p) => p.role !== 'business')
      .map((p) => {
        const info = map[p.id] || { count: 0, businesses: {}, performers: {} };
        const businessesOf = Object.keys(info.businesses).map((id) => bizName[id] || 'Negocio');
        const performers = Object.keys(info.performers).map((id) => nameOf[id] || 'Empleado');
        return { ...p, points: info.count, businesses: businessesOf, performers };
      })
      .sort((a, b) => b.points - a.points);

    setClientsList(clients);

    const lb = (businesses || [])
      .map((b) => ({ id: b.id, name: b.name, points: bizCount[b.id] || 0 }))
      .sort((a, b) => b.points - a.points);
    setLeaderboard(lb);
  };

  const fetchBusinesses = async () => {
    const { data, error } = await supabase.from('businesses').select('*');
    if (!error && data) setBusinessesList(data);
  };

  // ---- FIDELIDAD ----
  const fetchRewards = async () => {
    const { data, error } = await supabase.from('rewards').select('*').order('required_stamps', { ascending: true });
    if (!error && data) setRewardsList(data);
    else if (error) Alert.alert('Recompensas', error.message);
  };

  const addReward = async () => {
    const stamps = parseInt(rewardStamps, 10);
    if (!rewardName.trim() || !stamps || stamps < 1) return Alert.alert('Atención', 'Ingresa nombre y sellos válidos.');
    const business_id = await getBusinessId();
    const { error } = await supabase.from('rewards').insert([{ name: rewardName.trim(), required_stamps: stamps, business_id }]);
    if (error) Alert.alert('Error', error.message);
    else { setRewardName(''); setRewardStamps(''); fetchRewards(); }
  };

  const deleteReward = async (id) => {
    const { error } = await supabase.from('rewards').delete().eq('id', id);
    if (error) Alert.alert('Error', error.message);
    else fetchRewards();
  };

  // ---- RETOS ----
  const fetchChallenges = async () => {
    const { data, error } = await supabase.from('challenges').select('*').order('created_at', { ascending: false });
    if (!error && data) setChallengesList(data);
    else if (error) Alert.alert('Retos', error.message);
  };

  const addChallenge = async () => {
    const stamps = parseInt(challengeStamps, 10);
    if (!challengeTitle.trim() || !stamps || stamps < 1) return Alert.alert('Atención', 'Ingresa título y sellos válidos.');
    const business_id = await getBusinessId();
    const { error } = await supabase.from('challenges').insert([
      { title: challengeTitle.trim(), description: challengeDesc.trim() || null, required_stamps: stamps, business_id },
    ]);
    if (error) Alert.alert('Error', error.message);
    else { setChallengeTitle(''); setChallengeStamps(''); setChallengeDesc(''); fetchChallenges(); }
  };

  const deleteChallenge = async (id) => {
    const { error } = await supabase.from('challenges').delete().eq('id', id);
    if (error) Alert.alert('Error', error.message);
    else fetchChallenges();
  };

  // ---- PUBLICACIONES ----
  const fetchPublications = async () => {
    const { data, error } = await supabase.from('publications').select('*').order('created_at', { ascending: false });
    if (!error && data) setPublicationsList(data);
    else if (error) Alert.alert('Publicaciones', error.message);
  };

  const sendPublication = async () => {
    if (!pubTitle.trim()) return Alert.alert('Atención', 'Escribe un título para la publicación.');
    if (pubAudience === 'uno' && !pubRecipient) return Alert.alert('Atención', 'Selecciona un cliente.');
    const business_id = await getBusinessId();
    const { data: { session: s } } = await supabase.auth.getSession();
    const { error } = await supabase.from('publications').insert([
      {
        business_id,
        title: pubTitle.trim(),
        body: pubBody.trim() || null,
        recipient_id: pubAudience === 'uno' ? pubRecipient.id : null,
        created_by: s?.user?.id || null,
      },
    ]);
    if (error) Alert.alert('Error', error.message);
    else {
      const destino = pubAudience === 'uno' ? (pubRecipient.full_name || pubRecipient.email) : 'todos los clientes';
      Alert.alert('Publicado', `Mensaje enviado a ${destino}.`);
      setPubTitle(''); setPubBody(''); setPubRecipient(null); setPubAudience('todos');
      fetchPublications();
    }
  };

  const deletePublication = async (id) => {
    const { error } = await supabase.from('publications').delete().eq('id', id);
    if (error) Alert.alert('Error', error.message);
    else fetchPublications();
  };

  // ---- COMENTARIOS ----
  const fetchComments = async () => {
    const [{ data: comments, error }, { data: profiles }] = await Promise.all([
      supabase.from('comments').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, email'),
    ]);
    if (error) { Alert.alert('Comentarios', error.message); return; }
    const nameOf = {};
    (profiles || []).forEach((p) => { nameOf[p.id] = p.full_name || p.email || 'Cliente'; });
    setCommentsList((comments || []).map((c) => ({ ...c, author: nameOf[c.user_id] || 'Cliente' })));
  };

  const deleteComment = async (id) => {
    const { error } = await supabase.from('comments').delete().eq('id', id);
    if (error) Alert.alert('Error', error.message);
    else fetchComments();
  };

  // ---- NEGOCIOS ----
  const addBusiness = async () => {
    if (!businessName.trim()) return Alert.alert('Atención', 'Ingresa el nombre del negocio.');
    const { error } = await supabase.from('businesses').insert([{ name: businessName.trim() }]);
    if (error) Alert.alert('Error', error.message);
    else { setBusinessName(''); fetchBusinesses(); }
  };

  const deleteBusiness = async (id) => {
    const { error } = await supabase.from('businesses').delete().eq('id', id);
    if (error) Alert.alert('Error', error.message);
    else fetchBusinesses();
  };

  const assignMeBusiness = async (id) => {
    const { error } = await supabase.from('profiles').update({ business_id: id }).eq('id', session.user.id);
    if (error) Alert.alert('Error', error.message);
    else { setMyBusinessId(id); Alert.alert('Listo', 'Ahora darás puntos como este negocio.'); }
  };

  // ---- SCANNER ----
  const openScanner = async () => {
    if (!permission?.granted) await requestPermission();
    setCurrentScreen('scanner');
    setScanned(false);
  };

  const handleBarCodeScanned = async ({ data }) => {
    if (scanned) return;
    setScanned(true);
    setSelectedClientId(data);
    await fetchClientStamps(data);
    await fetchClientHistory(data);
    setCurrentScreen('profile');
  };

  const fetchClientStamps = async (userId) => {
    const { count } = await supabase.from('transactions').select('*', { count: 'exact', head: true }).eq('user_id', userId);
    setClientStamps(count || 0);
  };

  const fetchClientHistory = async (userId) => {
    const { data: txs, error } = await supabase
      .from('transactions')
      .select('id, created_at, performed_by, business_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) { Alert.alert('Historial', error.message); return; }

    const { data: profiles } = await supabase.from('profiles').select('id, full_name');
    const nameOf = {};
    (profiles || []).forEach((p) => { nameOf[p.id] = p.full_name; });

    const history = (txs || []).map((tx) => ({
      ...tx,
      performer: tx.performed_by ? (nameOf[tx.performed_by] || 'Empleado') : 'Sistema',
    }));

    setClientHistory(history);
  };

  const addStamp = async () => {
    const business_id = myBusinessId || (await getBusinessId());
    const { data: { session: s } } = await supabase.auth.getSession();
    const { error } = await supabase.from('transactions').insert([
      { user_id: selectedClientId, business_id, performed_by: s?.user?.id },
    ]);
    if (!error) { setClientStamps((p) => p + 1); Alert.alert('Sello sumado'); fetchClients(); }
    else Alert.alert('Error', error.message);
  };

  const removeStamp = async () => {
    const { data } = await supabase.from('transactions').select('id').eq('user_id', selectedClientId).order('created_at', { ascending: false }).limit(1);
    if (data?.length > 0) {
      await supabase.from('transactions').delete().eq('id', data[0].id);
      setClientStamps((p) => Math.max(0, p - 1));
      Alert.alert('Sello removido');
      fetchClients();
    }
  };

  const handleMenuClick = (title) => {
    if (title === 'Clientes') { fetchClients(); setCurrentScreen('clients'); }
    else if (title === 'Estadísticas') { fetchClients(); setCurrentScreen('stats'); }
    else if (title === 'Publicaciones') { fetchPublications(); fetchClients(); setCurrentScreen('publicaciones'); }
    else if (title === 'Comentarios') { fetchComments(); setCurrentScreen('comentarios'); }
    else if (title === 'Fidelidad') { fetchRewards(); setCurrentScreen('fidelidad'); }
    else if (title === 'Negocios') { fetchBusinesses(); setCurrentScreen('negocios'); }
    else if (title === 'Directorio') { fetchBusinesses(); setCurrentScreen('directory'); }
    else if (title === 'Retos') { fetchChallenges(); setCurrentScreen('retos'); }
    else alert(`Abriendo ${title}...`);
  };

  // ============================================================
  // LOGIN
  // ============================================================
  if (!session) {
    return (
      <View style={styles.containerLogin}>
        <Text style={styles.title}>Locos por las Polas</Text>
        <Text style={styles.subtitleLogin}>{isRegistering ? 'Crear cuenta' : 'Panel del Negocio'}</Text>
        <TextInput style={styles.input} placeholder="Correo" placeholderTextColor="#888" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
        <TextInput style={styles.input} placeholder="Contraseña" placeholderTextColor="#888" secureTextEntry value={password} onChangeText={setPassword} />
        <TouchableOpacity style={styles.loginButton} onPress={handleAuth}><Text style={styles.buttonText}>{isRegistering ? 'Registrarse' : 'Entrar'}</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setIsRegistering(!isRegistering)} style={{ marginTop: 20 }}><Text style={{ color: '#4fa3f7' }}>{isRegistering ? 'Inicia sesión' : 'Regístrate aquí'}</Text></TouchableOpacity>
      </View>
    );
  }

  const Header = ({ title }) => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => setCurrentScreen('dashboard')}>
        <Ionicons name="arrow-back" size={28} color="#333" />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={{ width: 28 }} />
    </View>
  );

  // ============================================================
  // CLIENTES
  // ============================================================
  if (currentScreen === 'clients') {
    return (
      <View style={styles.container}>
        <Header title="Clientes" />
        <FlatList
          data={clientsList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.clientCard}
              onPress={() => { setSelectedClientId(item.id); setClientStamps(item.points); fetchClientHistory(item.id); setCurrentScreen('profile'); }}
            >
              <View style={styles.clientAvatar}><Ionicons name="person" size={24} color="#fff" /></View>
              <View style={{ flex: 1, marginLeft: 15 }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#333' }}>{item.full_name || item.email || 'Cliente'}</Text>
                <Text style={{ fontSize: 12, color: '#888' }}>ID: {item.id.substring(0, 8)}...</Text>
                {item.businesses.length > 0 && (
                  <Text style={{ fontSize: 12, color: '#5c6bc0', marginTop: 2 }} numberOfLines={1}>
                    Negocio: {item.businesses.join(', ')}
                  </Text>
                )}
                {item.performers.length > 0 && (
                  <Text style={{ fontSize: 12, color: '#78909c', marginTop: 2 }} numberOfLines={1}>
                    Atendido por: {item.performers.join(', ')}
                  </Text>
                )}
              </View>
              <View style={styles.clientPointsBadge}>
                <Text style={{ fontWeight: 'bold', color: '#2e7d32' }}>{item.points} pts</Text>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={() => <Text style={styles.emptyText}>No hay clientes registrados aún.</Text>}
        />
      </View>
    );
  }

  // ============================================================
  // ESTADÍSTICAS (puntos por cliente)
  // ============================================================
  if (currentScreen === 'stats') {
    const top = clientsList.slice(0, 8);
    const totalPoints = clientsList.reduce((s, c) => s + c.points, 0);
    return (
      <View style={styles.container}>
        <Header title="Estadísticas" />
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}><Text style={styles.summaryValue}>{clientsList.length}</Text><Text style={styles.summaryLabel}>Clientes</Text></View>
            <View style={styles.summaryCard}><Text style={styles.summaryValue}>{totalPoints}</Text><Text style={styles.summaryLabel}>Puntos totales</Text></View>
            <View style={styles.summaryCard}><Text style={styles.summaryValue}>{top[0]?.points ?? 0}</Text><Text style={styles.summaryLabel}>Top cliente</Text></View>
          </View>

          <View style={styles.chartContainer}>
            <View style={styles.chartHeader}>
              <View style={[styles.iconBox, { backgroundColor: '#fff3cd' }]}><Ionicons name="person" size={16} color="#ffc107" /></View>
              <Text style={[styles.chartTitle, { color: '#ffc107' }]}>PUNTOS POR CLIENTE (TOP 8)</Text>
            </View>
            {top.length === 0 ? (
              <Text style={styles.emptyText}>No hay datos todavía.</Text>
            ) : (
              <CustomBarChart
                data={top.map((c) => c.points)}
                labels={top.map((c) => shortName(c.full_name || c.email))}
                color="#ffc107"
                horizontal
              />
            )}
          </View>

          <View style={[styles.chartContainer, { backgroundColor: '#e8eaf6' }]}>
            <View style={styles.chartHeader}>
              <View style={[styles.iconBox, { backgroundColor: '#c5cae9' }]}><Ionicons name="trophy" size={16} color="#5c6bc0" /></View>
              <Text style={[styles.chartTitle, { color: '#5c6bc0' }]}>RANKING DE NEGOCIOS</Text>
            </View>
            {leaderboard.length === 0 ? (
              <Text style={styles.emptyText}>No hay negocios registrados.</Text>
            ) : (
              leaderboard.map((b, i) => (
                <View key={b.id} style={styles.leaderRow}>
                  <Text style={styles.leaderPos}>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}</Text>
                  <Text style={styles.leaderName} numberOfLines={1}>{b.name}</Text>
                  <Text style={styles.leaderPoints}>{b.points} pts</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </View>
    );
  }

  // ============================================================
  // PUBLICACIONES
  // ============================================================
  if (currentScreen === 'publicaciones') {
    return (
      <View style={styles.container}>
        <Header title="Publicaciones" />
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Nueva publicación</Text>

          <View style={styles.audienceRow}>
            <TouchableOpacity style={[styles.audiencePill, pubAudience === 'todos' && styles.audienceActive]} onPress={() => setPubAudience('todos')}>
              <Ionicons name="people" size={16} color={pubAudience === 'todos' ? '#fff' : '#555'} />
              <Text style={{ color: pubAudience === 'todos' ? '#fff' : '#555', marginLeft: 5, fontWeight: 'bold' }}>A todos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.audiencePill, pubAudience === 'uno' && styles.audienceActive]} onPress={() => setPubAudience('uno')}>
              <Ionicons name="person" size={16} color={pubAudience === 'uno' ? '#fff' : '#555'} />
              <Text style={{ color: pubAudience === 'uno' ? '#fff' : '#555', marginLeft: 5, fontWeight: 'bold' }}>A un cliente</Text>
            </TouchableOpacity>
          </View>

          {pubAudience === 'uno' && (
            <TouchableOpacity style={styles.recipientSelect} onPress={() => setRecipientPicker(true)}>
              <Ionicons name="person-outline" size={18} color="#555" />
              <Text style={{ marginLeft: 8, color: pubRecipient ? '#333' : '#888' }}>
                {pubRecipient ? (pubRecipient.full_name || pubRecipient.email) : 'Seleccionar cliente...'}
              </Text>
            </TouchableOpacity>
          )}

          <TextInput style={styles.formInput} placeholder="Título" placeholderTextColor="#888" value={pubTitle} onChangeText={setPubTitle} />
          <TextInput style={[styles.formInput, { height: 90, textAlignVertical: 'top' }]} placeholder="Mensaje" placeholderTextColor="#888" multiline value={pubBody} onChangeText={setPubBody} />
          <TouchableOpacity style={styles.addButton} onPress={sendPublication}>
            <Text style={styles.buttonText}>Publicar</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={publicationsList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingTop: 0 }}
          renderItem={({ item }) => (
            <View style={styles.listRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>{item.title}</Text>
                {item.body ? <Text style={styles.listSubtitle} numberOfLines={2}>{item.body}</Text> : null}
                <Text style={styles.listSubtitle}>
                  {item.recipient_id ? '📩 Cliente individual' : '📣 Todos'} · {new Date(item.created_at).toLocaleDateString()}
                </Text>
              </View>
              <TouchableOpacity onPress={() => deletePublication(item.id)}>
                <Ionicons name="trash-outline" size={22} color="#d32f2f" />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.emptyText}>Aún no has publicado nada.</Text>}
        />

        <Modal visible={recipientPicker} transparent animationType="slide" onRequestClose={() => setRecipientPicker(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Elegir cliente</Text>
                <TouchableOpacity onPress={() => setRecipientPicker(false)} style={styles.closeModalButton}><Ionicons name="close" size={24} color="#333" /></TouchableOpacity>
              </View>
              <FlatList
                data={clientsList}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity style={styles.modalItem} onPress={() => { setPubRecipient(item); setRecipientPicker(false); }}>
                    <Text style={styles.modalItemText}>{item.full_name || item.email || 'Cliente'}</Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={() => <Text style={styles.emptyText}>No hay clientes.</Text>}
              />
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // ============================================================
  // COMENTARIOS
  // ============================================================
  if (currentScreen === 'comentarios') {
    const avg = commentsList.length
      ? (commentsList.reduce((s, c) => s + c.rating, 0) / commentsList.length).toFixed(1)
      : '0.0';
    return (
      <View style={styles.container}>
        <Header title="Comentarios" />
        <View style={styles.avgCard}>
          <Text style={styles.avgValue}>{avg}</Text>
          <StarRating rating={Math.round(parseFloat(avg))} />
          <Text style={styles.avgLabel}>{commentsList.length} reseñas</Text>
        </View>
        <FlatList
          data={commentsList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20 }}
          renderItem={({ item }) => (
            <View style={styles.commentCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontWeight: 'bold', color: '#333' }}>{item.author}</Text>
                <TouchableOpacity onPress={() => deleteComment(item.id)}>
                  <Ionicons name="trash-outline" size={18} color="#d32f2f" />
                </TouchableOpacity>
              </View>
              <View style={{ marginVertical: 6 }}><StarRating rating={item.rating} /></View>
              {item.body ? <Text style={{ color: '#555', fontSize: 14 }}>{item.body}</Text> : null}
              <Text style={{ color: '#aaa', fontSize: 11, marginTop: 6 }}>{new Date(item.created_at).toLocaleDateString()}</Text>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.emptyText}>Aún no hay reseñas.</Text>}
        />
      </View>
    );
  }

  // ============================================================
  // FIDELIDAD
  // ============================================================
  if (currentScreen === 'fidelidad') {
    return (
      <View style={styles.container}>
        <Header title="Fidelidad" />
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Nueva recompensa</Text>
          <TextInput style={styles.formInput} placeholder="Nombre (ej. Pola gratis)" placeholderTextColor="#888" value={rewardName} onChangeText={setRewardName} />
          <TextInput style={styles.formInput} placeholder="Sellos requeridos (ej. 6)" placeholderTextColor="#888" keyboardType="numeric" value={rewardStamps} onChangeText={setRewardStamps} />
          <TouchableOpacity style={styles.addButton} onPress={addReward}><Text style={styles.buttonText}>Agregar recompensa</Text></TouchableOpacity>
        </View>
        <FlatList
          data={rewardsList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingTop: 0 }}
          renderItem={({ item }) => (
            <View style={styles.listRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>{item.name}</Text>
                <Text style={styles.listSubtitle}>{item.required_stamps} sellos</Text>
              </View>
              <TouchableOpacity onPress={() => deleteReward(item.id)}><Ionicons name="trash-outline" size={22} color="#d32f2f" /></TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.emptyText}>No hay recompensas. Agrega la primera.</Text>}
        />
      </View>
    );
  }

  // ============================================================
  // NEGOCIOS (negocios participantes que dan puntos)
  // ============================================================
  if (currentScreen === 'negocios') {
    return (
      <View style={styles.container}>
        <Header title="Negocios" />
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Agregar negocio participante</Text>
          <TextInput style={styles.formInput} placeholder="Nombre del negocio" placeholderTextColor="#888" value={businessName} onChangeText={setBusinessName} />
          <TouchableOpacity style={styles.addButton} onPress={addBusiness}><Text style={styles.buttonText}>Agregar negocio</Text></TouchableOpacity>
        </View>

        <FlatList
          data={businessesList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingTop: 0 }}
          renderItem={({ item }) => (
            <View style={styles.listRow}>
              <View style={styles.clientAvatar}><Ionicons name="storefront" size={22} color="#fff" /></View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.listTitle}>{item.name}</Text>
                {myBusinessId === item.id && <Text style={styles.listSubtitle}>✓ Mi negocio</Text>}
              </View>
              {myBusinessId !== item.id && (
                <TouchableOpacity style={styles.accessButton} onPress={() => assignMeBusiness(item.id)}>
                  <Text style={styles.accessText}>Asignarme</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={{ marginLeft: 10 }} onPress={() => deleteBusiness(item.id)}>
                <Ionicons name="trash-outline" size={22} color="#d32f2f" />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.emptyText}>No hay negocios registrados. Agrega el primero.</Text>}
        />
      </View>
    );
  }

  // ============================================================
  // DIRECTORIO
  // ============================================================
  if (currentScreen === 'directory') {
    return (
      <View style={styles.container}>
        <Header title="Directorio Global" />
        <Text style={{ fontSize: 18, fontWeight: 'bold', marginHorizontal: 20, marginBottom: 10 }}>Empresas Registradas ({businessesList.length})</Text>
        <FlatList
          data={businessesList}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.businessCard}>
              <Ionicons name="storefront" size={24} color="#5c6bc0" />
              <Text style={{ marginLeft: 10, fontSize: 16, fontWeight: 'bold' }}>{item.name}</Text>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.emptyText}>No hay empresas.</Text>}
        />
      </View>
    );
  }

  // ============================================================
  // RETOS
  // ============================================================
  if (currentScreen === 'retos') {
    return (
      <View style={styles.container}>
        <Header title="Retos" />
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Nuevo reto</Text>
          <TextInput style={styles.formInput} placeholder="Título (ej. 5 visitas en diciembre)" placeholderTextColor="#888" value={challengeTitle} onChangeText={setChallengeTitle} />
          <TextInput style={styles.formInput} placeholder="Descripción (opcional)" placeholderTextColor="#888" value={challengeDesc} onChangeText={setChallengeDesc} />
          <TextInput style={styles.formInput} placeholder="Sellos requeridos (ej. 5)" placeholderTextColor="#888" keyboardType="numeric" value={challengeStamps} onChangeText={setChallengeStamps} />
          <TouchableOpacity style={styles.addButton} onPress={addChallenge}><Text style={styles.buttonText}>Crear reto</Text></TouchableOpacity>
        </View>
        <FlatList
          data={challengesList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingTop: 0 }}
          renderItem={({ item }) => (
            <View style={styles.listRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>{item.title}</Text>
                {item.description ? <Text style={styles.listSubtitle}>{item.description}</Text> : null}
                <Text style={styles.listSubtitle}>{item.required_stamps} sellos</Text>
              </View>
              <TouchableOpacity onPress={() => deleteChallenge(item.id)}><Ionicons name="trash-outline" size={22} color="#d32f2f" /></TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.emptyText}>No hay retos. Crea el primero.</Text>}
        />
      </View>
    );
  }

  // ============================================================
  // DASHBOARD
  // ============================================================
  if (currentScreen === 'dashboard') {
    const currentMenu = userRole === 'admin' ? ADMIN_MENU : EMPLOYEE_MENU;
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Consola</Text>
          <TouchableOpacity style={styles.roleToggle} onPress={() => setUserRole(userRole === 'admin' ? 'employee' : 'admin')}>
            <Text style={styles.roleToggleText}>Modo: {userRole}</Text>
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.grid}>
          {currentMenu.map((item) => (
            <TouchableOpacity key={item.id} style={[styles.card, { backgroundColor: item.color }]} onPress={() => handleMenuClick(item.title)}>
              <View style={styles.iconContainer}><Ionicons name={item.icon} size={32} color="white" /></View>
              <Text style={styles.cardTitle}>{item.title}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={styles.bottomNav}>
          <TouchableOpacity style={styles.navItem} onPress={openScanner}><Ionicons name="qr-code-outline" size={24} color="#555" /><Text style={styles.navText}>Escanear</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.navItem, styles.navItemActive]}><Ionicons name="grid" size={24} color="#5e35b1" /><Text style={[styles.navText, { color: '#5e35b1' }]}>Consola</Text></TouchableOpacity>
          <TouchableOpacity style={styles.navItem} onPress={handleLogout}><Ionicons name="log-out-outline" size={24} color="#d32f2f" /><Text style={[styles.navText, { color: '#d32f2f' }]}>Salir</Text></TouchableOpacity>
        </View>
      </View>
    );
  }

  // ============================================================
  // SCANNER
  // ============================================================
  if (currentScreen === 'scanner') {
    return (
      <View style={{ flex: 1, backgroundColor: 'black' }}>
        <CameraView style={{ flex: 1 }} facing="back" onBarcodeScanned={scanned ? undefined : handleBarCodeScanned} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} />
        <TouchableOpacity style={styles.closeButton} onPress={() => setCurrentScreen('dashboard')}><Text style={styles.buttonText}>Cancelar</Text></TouchableOpacity>
      </View>
    );
  }

  // ============================================================
  // PERFIL DEL CLIENTE
  // ============================================================
  if (currentScreen === 'profile') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: '#ffffff' }} contentContainerStyle={{ padding: 20, paddingTop: 50, paddingBottom: 40 }}>
        <View style={styles.profileHeader}>
          <TouchableOpacity onPress={() => setCurrentScreen('dashboard')}><Ionicons name="arrow-back" size={28} color="#333" /></TouchableOpacity>
          <Text style={styles.profileTitle}>Perfil del Cliente</Text>
          <View style={{ width: 28 }} />
        </View>
        <Text style={styles.clientIdText}>ID: {selectedClientId?.substring(0, 8)}...</Text>
        <View style={styles.bigCard}><Text style={styles.bigNumber}>{clientStamps}</Text><Text style={styles.bigText}>Puntos</Text></View>
        <View style={styles.actionRow}>
          <TouchableOpacity style={[styles.actionButton, { borderColor: '#d32f2f' }]} onPress={removeStamp}><Text style={[styles.actionText, { color: '#d32f2f' }]}>-1 Punto</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, { borderColor: '#2e7d32' }]} onPress={addStamp}><Text style={[styles.actionText, { color: '#2e7d32' }]}>+1 Punto</Text></TouchableOpacity>
        </View>

        <Text style={styles.historyHeading}>Historial de puntos</Text>
        {clientHistory.length === 0 ? (
          <Text style={styles.emptyText}>Sin transacciones todavía.</Text>
        ) : (
          clientHistory.map((tx) => (
            <View key={tx.id} style={styles.timelineRow}>
              <View style={styles.timelineIcon}><Ionicons name="beer" size={18} color="#2e7d32" /></View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.timelinePerformer}>{tx.performer}</Text>
                <Text style={styles.timelineDate}>{formatDate(tx.created_at)} · {formatTime(tx.created_at)}</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    );
  }
}

const styles = StyleSheet.create({
  containerLogin: { flex: 1, backgroundColor: '#121212', alignItems: 'center', justifyContent: 'center', padding: 20 },
  title: { fontSize: 32, fontWeight: 'bold', color: '#ffffff', marginBottom: 5 },
  subtitleLogin: { fontSize: 16, color: '#aaaaaa', marginBottom: 40 },
  input: { width: '100%', backgroundColor: '#1e1e1e', color: '#ffffff', padding: 15, borderRadius: 10, marginBottom: 15, fontSize: 16 },
  loginButton: { width: '100%', backgroundColor: '#2e7d32', paddingVertical: 15, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  buttonText: { color: '#ffffff', fontSize: 18, fontWeight: 'bold' },

  container: { flex: 1, backgroundColor: '#ffffff' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50 },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#111' },
  roleToggle: { backgroundColor: '#e0e0e0', padding: 10, borderRadius: 10 },
  roleToggleText: { fontSize: 12, fontWeight: 'bold' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', padding: 10, justifyContent: 'space-between' },
  card: { width: '47%', height: 120, borderRadius: 15, padding: 15, marginBottom: 15, justifyContent: 'space-between', elevation: 3 },
  iconContainer: { alignSelf: 'flex-end' },
  cardTitle: { color: '#ffffff', fontSize: 18, fontWeight: 'bold' },
  bottomNav: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', backgroundColor: '#f5f5f5', paddingVertical: 15, borderTopWidth: 1, borderTopColor: '#e0e0e0' },
  navItem: { alignItems: 'center' },
  navItemActive: { backgroundColor: '#ede7f6', paddingHorizontal: 20, paddingVertical: 5, borderRadius: 20 },
  navText: { fontSize: 12, color: '#555', marginTop: 4, fontWeight: '500' },
  closeButton: { position: 'absolute', bottom: 50, alignSelf: 'center', backgroundColor: '#d32f2f', paddingVertical: 15, paddingHorizontal: 30, borderRadius: 10 },

  profileContainer: { flex: 1, backgroundColor: '#ffffff', padding: 20, paddingTop: 50 },
  profileHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  profileTitle: { fontSize: 20, fontWeight: 'bold', color: '#333' },
  clientIdText: { textAlign: 'center', color: '#888', marginBottom: 20 },
  bigCard: { backgroundColor: '#4caf50', borderRadius: 20, padding: 40, alignItems: 'center', marginBottom: 30 },
  bigNumber: { fontSize: 80, fontWeight: 'bold', color: 'white' },
  bigText: { fontSize: 24, color: 'white', fontWeight: '600' },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 30 },
  actionButton: { flex: 1, borderWidth: 2, padding: 15, borderRadius: 30, alignItems: 'center', marginHorizontal: 5 },
  actionText: { fontSize: 18, fontWeight: 'bold' },
  historyHeading: { fontSize: 18, fontWeight: 'bold', color: '#333', marginTop: 20, marginBottom: 10 },
  timelineRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f5f5f5', borderRadius: 12, padding: 12, marginBottom: 8 },
  timelineIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#e8f5e9', justifyContent: 'center', alignItems: 'center' },
  timelinePerformer: { fontSize: 15, fontWeight: 'bold', color: '#333' },
  timelineDate: { fontSize: 12, color: '#888', marginTop: 2 },

  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  summaryCard: { flex: 1, backgroundColor: '#f5f5f5', borderRadius: 15, padding: 15, marginHorizontal: 4, alignItems: 'center' },
  summaryValue: { fontSize: 26, fontWeight: 'bold', color: '#333' },
  summaryLabel: { fontSize: 12, color: '#888', marginTop: 4 },

  chartContainer: { backgroundColor: '#fffde7', borderRadius: 20, padding: 15, marginBottom: 20 },
  chartHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  iconBox: { width: 35, height: 35, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  chartTitle: { fontSize: 16, fontWeight: 'bold' },
  leaderRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eee' },
  leaderPos: { width: 36, fontSize: 16, fontWeight: 'bold', color: '#5c6bc0' },
  leaderName: { flex: 1, fontSize: 15, color: '#333', fontWeight: '600' },
  leaderPoints: { fontSize: 15, fontWeight: 'bold', color: '#2e7d32' },

  barChartContainer: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', height: 160, paddingTop: 20, paddingBottom: 10 },
  barColumn: { alignItems: 'center', justifyContent: 'flex-end', height: '100%', flex: 1 },
  bar: { width: 24, borderTopLeftRadius: 5, borderTopRightRadius: 5, minHeight: 5 },
  barValue: { fontSize: 12, fontWeight: 'bold', marginBottom: 5, color: '#555' },
  barLabel: { fontSize: 9, color: '#888', marginTop: 5 },

  clientCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 15, borderRadius: 15, marginBottom: 10, elevation: 2, borderWidth: 1, borderColor: '#eee' },
  clientAvatar: { width: 45, height: 45, borderRadius: 22.5, backgroundColor: '#7cb342', justifyContent: 'center', alignItems: 'center' },
  clientPointsBadge: { backgroundColor: '#e8f5e9', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 15 },

  formCard: { margin: 20, padding: 15, backgroundColor: '#f5f5f5', borderRadius: 15 },
  formTitle: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 10 },
  formInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 12, fontSize: 15, color: '#333', marginBottom: 10 },
  addButton: { backgroundColor: '#2e7d32', paddingVertical: 13, borderRadius: 10, alignItems: 'center' },
  listRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 15, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#eee' },
  listTitle: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  listSubtitle: { fontSize: 13, color: '#888', marginTop: 2 },
  emptyText: { textAlign: 'center', color: '#888', marginTop: 20 },

  audienceRow: { flexDirection: 'row', marginBottom: 10 },
  audiencePill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 10, backgroundColor: '#e0e0e0', marginHorizontal: 3 },
  audienceActive: { backgroundColor: '#7cb342' },
  recipientSelect: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 12, marginBottom: 10 },

  avgCard: { margin: 20, padding: 15, backgroundColor: '#f5f5f5', borderRadius: 15, alignItems: 'center' },
  avgValue: { fontSize: 34, fontWeight: 'bold', color: '#333' },
  avgLabel: { fontSize: 12, color: '#888', marginTop: 4 },
  commentCard: { backgroundColor: '#fff', padding: 15, borderRadius: 15, marginBottom: 10, borderWidth: 1, borderColor: '#eee' },

  accessButton: { backgroundColor: '#2e7d32', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20 },
  accessRevoke: { backgroundColor: '#ffebee' },
  accessText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },

  businessCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f5f5f5', padding: 15, borderRadius: 10, marginHorizontal: 20, marginBottom: 10 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 25, borderTopRightRadius: 25, maxHeight: '70%', paddingBottom: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: '#333' },
  closeModalButton: { padding: 5, backgroundColor: '#f0f0f0', borderRadius: 20 },
  modalItem: { paddingVertical: 15, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#f5f5f5' },
  modalItemText: { fontSize: 18, color: '#555' },
});
