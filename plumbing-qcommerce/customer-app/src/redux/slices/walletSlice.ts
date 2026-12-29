import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { TransactionItem } from '../../services/wallet/walletRepository';

interface WalletState {
  balance: number;
  transactions: TransactionItem[];
  loading: boolean;
}

const initialState: WalletState = {
  balance: 0,
  transactions: [],
  loading: false,
};

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    setBalance: (state, action: PayloadAction<number>) => {
      state.balance = action.payload;
    },
    addFunds: (state, action: PayloadAction<number>) => {
      state.balance += action.payload;
    },
    setTransactions: (state, action: PayloadAction<TransactionItem[]>) => {
      state.transactions = action.payload;
    },
    addTransaction: (state, action: PayloadAction<TransactionItem>) => {
      state.transactions.unshift(action.payload);
    },
  },
});

export const { setBalance, addFunds, setTransactions, addTransaction } = walletSlice.actions;
export default walletSlice.reducer;
