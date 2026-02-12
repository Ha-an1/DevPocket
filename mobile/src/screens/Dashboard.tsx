import React, { useEffect, useState, useRef } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Button } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import axios from 'axios';

type DashboardScreenProps = {
  navigation: StackNavigationProp<RootStackParamList, 'Dashboard'>;
  route: RouteProp<RootStackParamList, 'Dashboard'>;
};

import WebSocketService from '../services/WebSocketService';

export default function DashboardScreen({ navigation, route }: DashboardScreenProps) {
  const { username, backendUrl } = route.params;
  const [agents, setAgents] = useState<string[]>([]);
  const [connecting, setConnecting] = useState(true);

  const fetchDevices = async () => {
    try {
        const token = await AsyncStorage.getItem('token');
        if (!token) return;

        const res = await axios.get(`${backendUrl}/devices`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        // Map backend device list to string ID array for now, or update state to handle objects
        // The current UI uses string[] in renderItem. Let's adapt it.
        // Actually, let's keep it simple: just list IDs for now, or names?
        // renderItem uses 'item' as ID and Title.
        // Let's us ID.
        setAgents(res.data.map((d: any) => d.id));
        setConnecting(false);

    } catch (err) {
        console.error('Fetch devices failed', err);
        setConnecting(false);
    }
  };

  useEffect(() => {
    initializeConnection();
    fetchDevices();

    // Subscribe to updates (Auto-refresh on new link)
    const unsubscribe = WebSocketService.addListener((data) => {
        if (data.type === 'AUTH_SUCCESS') {
            fetchDevices();
        }
    });

    // Refresh every 10s
    const interval = setInterval(fetchDevices, 10000);

    return () => {
        unsubscribe();
        clearInterval(interval);
    };
  }, []);

  const initializeConnection = async () => {
    try {
        const token = await AsyncStorage.getItem('token');
        if (token) {
            WebSocketService.connect();
        } else {
            navigation.replace('Login');
        }
    } catch (err) {
        console.error('Init failed', err);
    }
  };

  // Theme Colors
  const COLORS = {
      bg: '#09090b',
      card: '#18181b',
      text: '#fafafa',
      textDim: '#a1a1aa',
      primary: '#7C3AED',
      success: '#10b981',
      border: '#27272a'
  };

  const renderItem = ({ item }: { item: string }) => (
    <TouchableOpacity 
        style={styles.card} 
        onPress={() => navigation.navigate('FileExplorer', { deviceId: item })}
        activeOpacity={0.7}
    >
      <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>{item.substring(0, 8)}...</Text>
            <View style={styles.statusContainer}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>Online</Text>
            </View>
          </View>
          <View style={styles.iconContainer}>
              <Text style={{fontSize: 24}}>💻</Text>
          </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.username}>{username}</Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('AddDevice')}>
            <Text style={styles.addBtnText}>+</Text>
          </TouchableOpacity>
      </View>
      
      <Text style={styles.sectionTitle}>Connected Devices</Text>
      
      {connecting && <ActivityIndicator color={COLORS.primary} style={{marginTop: 20}} />}
      
      <FlatList
        data={agents}
        keyExtractor={(item) => item}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={!connecting ? <Text style={styles.empty}>No devices found. Pair a new device with (+).</Text> : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#09090b' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30, marginTop: 20 },
  greeting: { color: '#a1a1aa', fontSize: 14 },
  username: { color: '#fafafa', fontSize: 24, fontWeight: 'bold' },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#27272a', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#3f3f46' },
  addBtnText: { color: '#fafafa', fontSize: 24, lineHeight: 28 },
  
  sectionTitle: { color: '#a1a1aa', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 15 },
  
  card: { backgroundColor: '#18181b', borderRadius: 16, marginBottom: 15, padding: 0, borderWidth: 1, borderColor: '#27272a' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20 },
  cardTitle: { fontSize: 18, fontWeight: 'bold', color: '#fafafa', marginBottom: 4 },
  statusContainer: { flexDirection: 'row', alignItems: 'center' },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#10b981', marginRight: 6 },
  statusText: { color: '#10b981', fontSize: 12, fontWeight: '500' },
  iconContainer: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#27272a', alignItems: 'center', justifyContent: 'center' },
  
  divider: { height: 1, backgroundColor: '#27272a' },
  
  actionRow: { flexDirection: 'row', padding: 10 },
  actionBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 8 },
  actionBtnText: { color: '#a1a1aa', fontSize: 14, fontWeight: '600' },
  
  empty: { textAlign: 'center', marginTop: 40, color: '#52525b' },
});
