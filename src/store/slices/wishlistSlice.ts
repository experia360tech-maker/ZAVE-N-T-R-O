import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

interface WishlistState {
  productIds: string[];
  loading: boolean;
}

const GUEST_WISHLIST_KEY = 'madora_guest_wishlist';
const LEGACY_WISHLIST_KEY = 'vl_demo_wishlist';

function readGuestWishlist(): string[] {
  try {
    const current = localStorage.getItem(GUEST_WISHLIST_KEY);
    if (current) return JSON.parse(current);
    const legacy = localStorage.getItem(LEGACY_WISHLIST_KEY);
    if (!legacy) return [];
    localStorage.setItem(GUEST_WISHLIST_KEY, legacy);
    localStorage.removeItem(LEGACY_WISHLIST_KEY);
    return JSON.parse(legacy);
  } catch {
    return [];
  }
}

const initialState: WishlistState = {
  productIds: [],
  loading: false,
};

export const fetchWishlist = createAsyncThunk(
  'wishlist/fetchWishlist',
  async (userId: string) => {
    if (!isSupabaseConfigured) {
      return readGuestWishlist();
    }
    const { data } = await supabase
      .from('wishlists')
      .select('product_id')
      .eq('user_id', userId);
    return (data ?? []).map((r) => r.product_id as string);
  }
);

export const toggleWishlistItem = createAsyncThunk(
  'wishlist/toggle',
  async ({ userId, productId }: { userId: string; productId: string }, { getState }) => {
    const state = getState() as { wishlist: WishlistState };
    const exists = state.wishlist.productIds.includes(productId);
    if (!isSupabaseConfigured) {
      const next = exists
        ? state.wishlist.productIds.filter((id) => id !== productId)
        : [...state.wishlist.productIds, productId];
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
      return { productId, added: !exists };
    }
    if (exists) {
      await supabase
        .from('wishlists')
        .delete()
        .eq('user_id', userId)
        .eq('product_id', productId);
      return { productId, added: false };
    } else {
      await supabase.from('wishlists').insert({ user_id: userId, product_id: productId });
      return { productId, added: true };
    }
  }
);

const wishlistSlice = createSlice({
  name: 'wishlist',
  initialState,
  reducers: {
    clearWishlist(state) {
      state.productIds = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWishlist.fulfilled, (state, action) => {
        state.productIds = action.payload;
      })
      .addCase(toggleWishlistItem.fulfilled, (state, action) => {
        if (action.payload.added) {
          if (!state.productIds.includes(action.payload.productId)) {
            state.productIds.push(action.payload.productId);
          }
        } else {
          state.productIds = state.productIds.filter((id) => id !== action.payload.productId);
        }
      });
  },
});

export const { clearWishlist } = wishlistSlice.actions;
export default wishlistSlice.reducer;
