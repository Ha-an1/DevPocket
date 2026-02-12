import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import axios from 'axios';

type LoginScreenProps = {
  navigation: StackNavigationProp<RootStackParamList, 'Login'>;
};

export default function LoginScreen({ navigation }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [backendUrl, setBackendUrl] = useState('http://192.168.1.5:3000'); // Default example
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Load saved settings
    AsyncStorage.getItem('backendUrl').then(url => {
      if (url) setBackendUrl(url);
    });
    AsyncStorage.getItem('email').then(savedEmail => {
      if (savedEmail) setEmail(savedEmail);
    });
  }, []);

  const handleAuth = async () => {
    if (!email || !password || !backendUrl) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    setLoading(true);
    try {
      const endpoint = isRegistering ? '/auth/register' : '/auth/login';
      const response = await axios.post(`${backendUrl}${endpoint}`, {
        email,
        password,
        role: 'mobile',
        deviceId: 'mobile-device-placeholder' // In real app, get distinct ID
      });

      // Save settings
      await AsyncStorage.setItem('backendUrl', backendUrl);
      await AsyncStorage.setItem('email', email);
      
      const { token, user } = response.data;
      if (token) {
          await AsyncStorage.setItem('token', token);
      }

      // Navigate
      navigation.replace('Dashboard', { 
          username: user?.email || email, 
          backendUrl 
      });

    } catch (error: any) {
      console.log('Login Error: ', error);
      const msg = error.response?.data?.error || error.message;
      Alert.alert('Authentication Failed', `URL: ${backendUrl}\nError: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  // Theme Colors
  const COLORS = {
      bg: '#09090b',
      card: '#18181b',
      text: '#fafafa',
      textDim: '#a1a1aa',
      primary: '#7C3AED',
      border: '#27272a',
      input: '#27272a'
  };

  return (
    <View style={[styles.container, { backgroundColor: COLORS.bg }]}>
      <Text style={[styles.title, { color: COLORS.primary }]}>DevPocket</Text>
      
      <Text style={[styles.label, { color: COLORS.textDim }]}>Backend URL</Text>
      <TextInput 
        style={[styles.input, { backgroundColor: COLORS.input, borderColor: COLORS.border, color: COLORS.text }]} 
        value={backendUrl} 
        onChangeText={setBackendUrl} 
        placeholder="http://192.168.x.x:3000"
        placeholderTextColor="#52525b"
        autoCapitalize="none"
      />

      <Text style={[styles.label, { color: COLORS.textDim }]}>Email</Text>
      <TextInput 
        style={[styles.input, { backgroundColor: COLORS.input, borderColor: COLORS.border, color: COLORS.text }]} 
        value={email} 
        onChangeText={setEmail} 
        placeholder="user@example.com"
        placeholderTextColor="#52525b"
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <Text style={[styles.label, { color: COLORS.textDim }]}>Password</Text>
      <TextInput 
        style={[styles.input, { backgroundColor: COLORS.input, borderColor: COLORS.border, color: COLORS.text }]} 
        value={password} 
        onChangeText={setPassword} 
        placeholder="********"
        placeholderTextColor="#52525b"
        secureTextEntry
      />

      <View style={{ marginTop: 10 }}>
          <Button 
            title={loading ? "Processing..." : (isRegistering ? "Register" : "Login")} 
            onPress={handleAuth} 
            color={COLORS.primary}
            disabled={loading} 
          />
      </View>

      <View style={{ marginTop: 20 }}>
        <Button 
            title={isRegistering ? "Switch to Login" : "Switch to Register"} 
            onPress={() => setIsRegistering(!isRegistering)} 
            color="#52525b"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 30 },
  title: { fontSize: 36, fontWeight: 'bold', marginBottom: 50, textAlign: 'center', letterSpacing: 1 },
  label: { fontSize: 14, marginBottom: 8, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { borderWidth: 1, padding: 15, marginBottom: 25, borderRadius: 8, fontSize: 16 },
});
