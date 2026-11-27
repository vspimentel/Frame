import { useGetConfig } from '#hooks/services/general/useGetConfig';
import { useGetMediaCounts } from '#hooks/services/general/useGetMediaCounts';
import { AppConfig, MediaCounts } from '#types/common';
import { createContext, ReactNode, useState } from 'react';

export type AppContextType = {
    config: AppConfig;
    counts: MediaCounts;
    showSettingsModal: boolean;
    setShowSettingsModal: (value: boolean) => void;
    showHistoryModal: boolean;
    setShowHistoryModal: (value: boolean) => void;
};

export const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppContextProvider = ({ children }: { children: ReactNode }) => {

    const [showSettingsModal, setShowSettingsModal] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);

    const { data: config } = useGetConfig() as { data: AppConfig };
    const { data: counts } = useGetMediaCounts() as { data: MediaCounts };

    return (
        <AppContext.Provider
            value={{
                showSettingsModal,
                setShowSettingsModal,
                showHistoryModal,
                setShowHistoryModal,
                config,
                counts
            }}
        >
            {children}
        </AppContext.Provider>
    );
};
