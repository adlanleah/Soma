import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VerifyAdminEmailChange } from './verify-admin-email-change';

describe('VerifyAdminEmailChange', () => {
  let component: VerifyAdminEmailChange;
  let fixture: ComponentFixture<VerifyAdminEmailChange>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VerifyAdminEmailChange],
    }).compileComponents();

    fixture = TestBed.createComponent(VerifyAdminEmailChange);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
