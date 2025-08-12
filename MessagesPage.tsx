import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

// ⛔ تم حذف استيراد Layout من هنا لأنه لم يعد مطلوبًا

import LoadingSpinner from '@/components/LoadingSpinner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tables } from '@/integrations/supabase/types';
import { formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';

type Profile = Tables<'profiles'>;
type MessageWithProfiles = Tables<'messages'> & { sender: Profile; receiver: Profile };

interface Conversation {
  user: Profile;
  lastMessage: Tables<'messages'>;
}

const getInitials = (name: string) => {
    if (!name) return '';
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
};

const MessagesPage = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    const { data: conversations, isLoading } = useQuery<Conversation[], Error>({
        queryKey: ['conversations', user?.id],
        queryFn: async () => {
            if (!user?.id) return [];

            const { data, error } = await supabase
                .from('messages')
                .select('*, sender:profiles!sender_id(*), receiver:profiles!receiver_id(*)')
                .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
                .order('created_at', { ascending: false });

            if (error) {
                console.error('Error fetching conversations:', error);
                throw error;
            }

            const conversationMap = new Map<string, Conversation>();

            (data as MessageWithProfiles[]).forEach(message => {
                const otherUser = message.sender_id === user.id ? message.receiver : message.sender;
                if (otherUser && !conversationMap.has(otherUser.id)) {
                    conversationMap.set(otherUser.id, {
                        user: otherUser,
                        lastMessage: message,
                    });
                }
            });

            return Array.from(conversationMap.values());
        },
        enabled: !!user?.id,
    });

    // ⛔ تم حذف دالة handleNavigateLayout لأنها لم تعد مطلوبة

    // ✅ لاحظ أننا نرجع المكون <Card> مباشرة بدون Layout
    return (
        <Card>
            <CardHeader>
                <CardTitle>محادثاتك</CardTitle>
            </CardHeader>
            <CardContent>
                {isLoading && <div className="flex justify-center p-8"><LoadingSpinner /></div>}
                {!isLoading && conversations && conversations.length > 0 ? (
                    <div className="space-y-4">
                        {conversations.map(convo => (
                            <div
                                key={convo.user.id}
                                className="flex items-center gap-4 p-3 rounded-lg hover:bg-muted cursor-pointer transition-colors"
                                onClick={() => navigate(`/chat/${convo.user.id}`)}
                            >
                                <Avatar className="h-12 w-12">
                                    <AvatarImage src={convo.user.avatar_url || undefined} />
                                    <AvatarFallback>{getInitials(convo.user.full_name || '')}</AvatarFallback>
                                </Avatar>
                                <div className="flex-1 overflow-hidden">
                                    <div className="flex justify-between items-baseline">
                                        <p className="font-semibold truncate">{convo.user.full_name}</p>
                                        <p className="text-xs text-muted-foreground whitespace-nowrap">
                                            {formatDistanceToNow(new Date(convo.lastMessage.created_at), { addSuffix: true, locale: ar })}
                                        </p>
                                    </div>
                                    <p className="text-sm text-muted-foreground truncate">
                                        {convo.lastMessage.sender_id === user?.id ? 'أنت: ' : ''}{convo.lastMessage.content}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    !isLoading && <p className="text-center text-muted-foreground p-8">لا توجد محادثات حتى الآن.</p>
                )}
            </CardContent>
        </Card>
    );
};

export default MessagesPage;
