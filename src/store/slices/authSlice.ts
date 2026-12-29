import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Profile, Vendor, Store } from '@/types/database';
import { clearStoredApiSession, getStoredApiSession } from '@/lib/apiAuth';

interface AuthState {
  user: { id: string; email: string } | null;
  profile: Profile | null;
  vendor: Vendor | null;
  store: Store | null;
  loading: boolean;
  initialized: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  profile: null,
  vendor: null,
  store: null,
  loading: false,
  initialized: false,
  error: null,
};

export const fetchSessionAndProfile = createAsyncThunk(
  'auth/fetchSessionAndProfile',
  async (_, { rejectWithValue }) => {
    const apiSession = getStoredApiSession();
    if (apiSession) {
      return {
        user: { id: apiSession.profile.id, email: apiSession.profile.email },
        profile: apiSession.profile,
        vendor: null,
        store: null,
      };
    }
    if (!isSupabaseConfigured) {
      return { user: null, profile: null, vendor: null, store: null };
    }
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!session?.user) {
        return { user: null, profile: null, vendor: null, store: null };
      }

      const { data: profile, error: pErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      if (pErr) throw pErr;

      let vendor: Vendor | null = null;
      let store: Store | null = null;

      if (profile?.role === 'vendor') {
        const { data: vData } = await supabase
          .from('vendors')
          .select('*')
          .eq('user_id', session.user.id)
          .maybeSingle();
        vendor = vData ?? null;
        if (vendor) {
          const { data: sData } = await supabase
            .from('stores')
            .select('*')
            .eq('vendor_id', vendor.id)
            .maybeSingle();
          store = sData ?? null;
        }
      }

      return {
        user: { id: session.user.id, email: session.user.email ?? '' },
        profile: profile as Profile,
        vendor,
        store,
      };
    } catch (err: any) {
      return rejectWithValue(err.message ?? 'Failed to restore session');
    }
  }
);

export const signOutUser = createAsyncThunk('auth/signOutUser', async () => {
  clearStoredApiSession();
  if (isSupabaseConfigured) {
    await supabase.auth.signOut();
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
    setProfile(state, action: PayloadAction<Profile | null>) {
      state.profile = action.payload;
    },
    setStore(state, action: PayloadAction<Store | null>) {
      state.store = action.payload;
    },
    setApiSession(state, action: PayloadAction<Profile>) {
      state.user = { id: action.payload.id, email: action.payload.email };
      state.profile = action.payload;
      state.vendor = null;
      state.store = null;
      state.initialized = true;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSessionAndProfile.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchSessionAndProfile.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.profile = action.payload.profile;
        state.vendor = action.payload.vendor;
        state.store = action.payload.store;
        state.loading = false;
        state.initialized = true;
        state.error = null;
      })
      .addCase(fetchSessionAndProfile.rejected, (state, action) => {
        state.loading = false;
        state.initialized = true;
        state.error = action.payload as string;
      })
      .addCase(signOutUser.fulfilled, (state) => {
        state.user = null;
        state.profile = null;
        state.vendor = null;
        state.store = null;
      });
  },
});

export const { setAuthError, setProfile, setStore, setApiSession } = authSlice.actions;
export default authSlice.reducer;
