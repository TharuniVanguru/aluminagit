import { Header } from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  User, Github, Linkedin, Search, MessageCircle,
  Briefcase, Award, Users, ExternalLink, Loader2,
  RefreshCw, Building2, MapPin,
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/utils/api';
import { useToast } from '@/hooks/use-toast';

export const AlumniDirectory = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [alumni, setAlumni] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // ========================================
  // FETCH REAL ALUMNI — uses /users/alumni
  // ========================================
  const fetchAlumni = async () => {
    try {
      setLoading(true);
      const response = await api.get('/users/alumni');   // ← FIXED endpoint
      const data = response.data;
      // Backend returns { success, total, alumni: [...] }
      const list = data?.alumni || data?.users || (Array.isArray(data) ? data : []);
      setAlumni(list);
    } catch (error: any) {
      console.log('FETCH ALUMNI ERROR:', error);
      toast({
        title: 'Error',
        description: 'Failed to load alumni. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAlumni(); }, []);

  const filteredAlumni = useMemo(() => {
    if (!searchQuery.trim()) return alumni;
    const q = searchQuery.toLowerCase();
    return alumni.filter(
      (a) =>
        a.name?.toLowerCase().includes(q) ||
        a.company?.toLowerCase().includes(q) ||
        a.jobRole?.toLowerCase().includes(q) ||
        a.domain?.toLowerCase().includes(q) ||
        a.skills?.some((s: string) => s.toLowerCase().includes(q))
    );
  }, [alumni, searchQuery]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center h-[80vh]">
          <div className="text-center">
            <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
            <h2 className="text-2xl font-bold">Loading Alumni...</h2>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-6">

        <div className="mb-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold mb-2">Alumni Directory</h1>
            <p className="text-muted-foreground max-w-2xl">
              Connect with successful alumni, discover mentors, and industry professionals.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge className="bg-primary text-white px-5 py-2 text-sm">
              <Users className="h-4 w-4 mr-2" />
              {filteredAlumni.length} Alumni Found
            </Badge>
            <Button variant="outline" size="sm" onClick={fetchAlumni}>
              <RefreshCw className="h-4 w-4 mr-1" /> Refresh
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
          {[
            { label: 'Total Alumni', value: alumni.length, icon: Users },
            { label: 'Available Mentors', value: alumni.filter(a => a.mentorshipAvailable).length, icon: Award },
            { label: 'Companies', value: new Set(alumni.map(a => a.company).filter(Boolean)).size, icon: Building2 },
            { label: 'Domains', value: new Set(alumni.map(a => a.domain).filter(Boolean)).size, icon: Briefcase },
          ].map((stat) => (
            <Card key={stat.label} className="shadow-md border-0">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                    <p className="text-3xl font-bold">{stat.value}</p>
                  </div>
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <stat.icon className="h-6 w-6 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mb-8">
          <div className="relative max-w-2xl">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by name, company, domain, or skills..."
              className="pl-10 h-12 rounded-xl"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-5">
          {filteredAlumni.length === 0 ? (
            <div className="text-center py-20">
              <Users className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-2xl font-bold mb-2">No Alumni Found</h2>
              <p className="text-muted-foreground">
                {searchQuery ? 'Try searching with another keyword.' : 'No alumni registered yet. Admin can upload alumni via Excel.'}
              </p>
            </div>
          ) : (
            filteredAlumni.map((alum) => (
              <Card key={alum._id} className="shadow-md hover:shadow-xl transition-all duration-300 border-0">
                <CardContent className="p-6">
                  <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-6">
                    <div className="flex items-start gap-5 flex-1">
                      <div className="h-20 w-20 rounded-full bg-gradient-to-r from-primary to-purple-600 flex items-center justify-center flex-shrink-0 shadow-lg">
                        {alum.profileImage ? (
                          <img src={alum.profileImage} alt={alum.name} className="h-20 w-20 rounded-full object-cover" />
                        ) : (
                          <User className="h-10 w-10 text-white" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <h2 className="text-2xl font-bold">{alum.name}</h2>
                          {alum.isVerified && <Badge className="bg-green-100 text-green-700">✓ Verified</Badge>}
                          {alum.mentorshipAvailable && <Badge className="bg-blue-100 text-blue-700">Available for Mentorship</Badge>}
                        </div>
                        <p className="text-muted-foreground mb-3">
                          {alum.jobRole || 'Professional'}{alum.company ? ` at ${alum.company}` : ''}
                        </p>
                        <div className="flex flex-wrap gap-4 mb-4">
                          {alum.domain && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Briefcase className="h-4 w-4" />{alum.domain}
                            </div>
                          )}
                          {alum.batch && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <MapPin className="h-4 w-4" />Batch {alum.batch}
                            </div>
                          )}
                          {alum.branch && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Building2 className="h-4 w-4" />{alum.branch}
                            </div>
                          )}
                        </div>
                        {alum.bio && (
                          <p className="text-sm text-muted-foreground leading-7 mb-4">{alum.bio}</p>
                        )}
                        {alum.skills?.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-4">
                            {alum.skills.slice(0, 6).map((skill: string) => (
                              <Badge key={skill} variant="outline" className="text-xs">{skill}</Badge>
                            ))}
                            {alum.skills.length > 6 && (
                              <Badge variant="outline" className="text-xs">+{alum.skills.length - 6} more</Badge>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-4">
                          {alum.linkedinUrl && (
                            <a href={alum.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:opacity-70 transition">
                              <Linkedin className="h-5 w-5" />
                            </a>
                          )}
                          {alum.githubUrl && (
                            <a href={alum.githubUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:opacity-70 transition">
                              <Github className="h-5 w-5" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-3 xl:w-52">
                      <Button className="w-full" onClick={() => navigate(`/student/guidance/${alum._id}`)}>
                        <MessageCircle className="h-4 w-4 mr-2" />Request Guidance
                      </Button>
                      <Button variant="outline" className="w-full" onClick={() => navigate(`/student/chat/${alum._id}`)}>
                        <ExternalLink className="h-4 w-4 mr-2" />Message
                      </Button>
                      <div className="p-3 rounded-xl bg-muted/40">
                        <div className="flex items-center justify-between text-sm mb-2">
                          <span>Trust Score</span>
                          <Award className="h-4 w-4 text-yellow-500" />
                        </div>
                        <p className="text-2xl font-bold">{alum.trustScore || 40}</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </main>
    </div>
  );
};

export default AlumniDirectory;