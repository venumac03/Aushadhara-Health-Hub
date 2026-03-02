import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Pill, LogOut, User as UserIcon, Bell } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function Navbar() {
  const { user, logout } = useAuth();
  const [location] = useLocation();

  const isEmergencyActive = document.body.classList.contains('emergency-mode');

  return (
    <nav className={`sticky top-0 z-50 w-full border-b backdrop-blur-xl ${isEmergencyActive ? 'bg-black/90 border-red-500/50 text-yellow-400' : 'bg-background/80 border-border/40'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link href="/" className="flex items-center gap-2 group">
            <div className={`p-2 rounded-xl transition-all duration-300 ${isEmergencyActive ? 'bg-red-500/20 text-red-500' : 'bg-primary/10 text-primary group-hover:bg-primary/20'}`}>
              <Pill className="h-6 w-6" />
            </div>
            <span className="font-display font-bold text-xl tracking-tight">Aushadhara</span>
          </Link>

          <div className="flex items-center gap-4">
            {user ? (
              <>
                <div className="hidden md:flex gap-1 mr-4">
                  <Button variant={location.startsWith('/user') ? 'secondary' : 'ghost'} asChild className="hover-elevate">
                    <Link href="/user">Patient Area</Link>
                  </Button>
                  <Button variant={location.startsWith('/pharmacist') ? 'secondary' : 'ghost'} asChild className="hover-elevate">
                    <Link href="/pharmacist">Pharmacist</Link>
                  </Button>
                  <Button variant={location.startsWith('/delivery') ? 'secondary' : 'ghost'} asChild className="hover-elevate">
                    <Link href="/delivery">Delivery</Link>
                  </Button>
                  {user.role === 'ADMIN' && (
                    <Button variant={location.startsWith('/admin') ? 'secondary' : 'ghost'} asChild className="hover-elevate text-destructive">
                      <Link href="/admin">Admin</Link>
                    </Button>
                  )}
                </div>

                <Button variant="ghost" size="icon" className="relative hover-elevate">
                  <Bell className="h-5 w-5" />
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-destructive"></span>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-10 w-10 rounded-full hover-elevate">
                      <Avatar className="h-10 w-10 border-2 border-primary/20">
                        <AvatarImage src={user.profileImageUrl || ''} alt={user.firstName || 'User'} />
                        <AvatarFallback className="bg-primary/10 text-primary">
                          <UserIcon className="h-5 w-5" />
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end" forceMount>
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">{user.firstName} {user.lastName}</p>
                        <p className="text-xs leading-none text-muted-foreground">
                          {user.email}
                        </p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/user">Patient Area</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/pharmacist">Pharmacist Area</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/delivery">Delivery Area</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="md:hidden" />
                    <DropdownMenuItem onClick={() => logout()} className="text-destructive focus:bg-destructive/10 cursor-pointer">
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>Log out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button onClick={() => window.location.href = '/api/login'} className="hover-elevate shadow-lg shadow-primary/20">
                Sign In
              </Button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
