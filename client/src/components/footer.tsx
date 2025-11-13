export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t mt-20">
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
          <div className="space-y-3">
            <h3 className="text-base font-semibold">About JobHuntr</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              AI-powered CV analysis to help job seekers optimize their resumes for Applicant Tracking Systems and stand out to employers.
            </p>
          </div>
          
          <div className="space-y-3">
            <h3 className="text-base font-semibold">Quick Links</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <a href="#" className="hover:text-foreground transition-colors hover-elevate inline-block">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-foreground transition-colors hover-elevate inline-block">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-foreground transition-colors hover-elevate inline-block">
                  Terms of Service
                </a>
              </li>
            </ul>
          </div>
          
          <div className="space-y-3">
            <h3 className="text-base font-semibold">Contact</h3>
            <p className="text-sm text-muted-foreground">
              Questions or feedback? We'd love to hear from you.
            </p>
            <a 
              href="mailto:hello@jobhuntr.co" 
              className="text-sm text-primary hover:underline inline-block"
            >
              hello@jobhuntr.co
            </a>
          </div>
        </div>
        
        <div className="mt-12 pt-8 border-t text-center text-sm text-muted-foreground">
          <p>© {currentYear} JobHuntr. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
